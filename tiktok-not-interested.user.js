// ==UserScript==
// @name         TikTok Not Interested Button
// @version      15.1
// @description  ALPHA: Adds a direct "Not Interested" button to the action bar of videos on the For You feed. Currently only works on the For You feed, not other feeds.
// @namespace    https://github.com/DrScarab/tiktok-not-interested
// @author       DrScarab
// @license      MIT
// @homepageURL  https://github.com/DrScarab/tiktok-not-interested
// @supportURL   https://github.com/DrScarab/tiktok-not-interested/issues
// @updateURL    https://raw.githubusercontent.com/DrScarab/tiktok-not-interested/main/tiktok-not-interested.user.js
// @downloadURL  https://raw.githubusercontent.com/DrScarab/tiktok-not-interested/main/tiktok-not-interested.user.js
// @match        https://www.tiktok.com/*
// @grant        none
// @run-at       document-end
// ==/UserScript==

(function() {
    'use strict';

    var feedItems = [];   // items in feed order: [{itemId, authorId}]
    var dismissed = {};
    var seenCache = {};
    var processing = false;
    var lastRun = 0;

    function log() {
        var args = Array.prototype.slice.call(arguments);
        console.log('[NI]', args.join(' '));
    }

    function getCsrfToken() {
        var m = document.cookie.match(/\bcsrfToken=([^;]+)/);
        if (m) return m[1];
        try {
            var el = document.getElementById('__UNIVERSAL_DATA_FOR_REHYDRATION__');
            if (el) return JSON.parse(el.textContent).__DEFAULT_SCOPE__?.['webapp.app-context']?.csrfToken;
        } catch(e) {}
        return null;
    }

    function sendNotInterested(itemId, authorId) {
        var csrf = getCsrfToken();
        var fd = new URLSearchParams();
        fd.append('item_id', itemId);
        fd.append('item_author_id', authorId);
        var h = { 'Content-Type': 'application/x-www-form-urlencoded' };
        if (csrf) h['x-csrf-token'] = csrf;
        return fetch('/api/dislike/item/', { method: 'POST', headers: h, body: fd.toString(), credentials: 'include' });
    }

    function showToast(msg, err) {
        var t = document.createElement('div');
        t.textContent = msg;
        Object.assign(t.style, {
            position: 'fixed', bottom: '80px', left: '50%', transform: 'translateX(-50%)',
            background: err ? 'rgba(220,40,40,0.95)' : 'rgba(37,37,37,0.95)',
            color: '#fff', padding: '12px 24px', borderRadius: '8px', fontSize: '15px',
            fontWeight: '600', zIndex: '10000', fontFamily: '-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif'
        });
        document.body.appendChild(t);
        setTimeout(function() { t.style.transition = 'opacity 0.3s'; t.style.opacity = '0'; setTimeout(function() { t.remove(); }, 300); }, 2500);
    }

    function createNotInterestedBtn(isDismissed) {
        var btn = document.createElement('div');
        btn.setAttribute('role', 'button');
        btn.setAttribute('tabindex', '0');
        btn.setAttribute('aria-label', isDismissed ? 'Dismissed' : 'Not interested');
        btn.setAttribute('data-e2e', 'not-interested-icon');
        Object.assign(btn.style, {
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            cursor: isDismissed ? 'default' : 'pointer', userSelect: 'none', flexShrink: '0', padding: '2px 0',
            opacity: isDismissed ? '0.5' : '1'
        });
        var icon = document.createElement('span');
        Object.assign(icon.style, {
            width: '32px', height: '32px', borderRadius: '50%',
            background: 'var(--tux-v2-color-ui-shape-neutral-4, rgba(37,37,37,0.6))',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '16px', lineHeight: '1', transition: 'background 0.2s'
        });
        icon.textContent = isDismissed ? '\u2713' : '\uD83E\uDD2E';
        var label = document.createElement('strong');
        label.textContent = isDismissed ? 'Dismissed' : 'Not interested';
        Object.assign(label.style, {
            color: isDismissed ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.75)',
            fontSize: '12px', fontWeight: '600', lineHeight: '18px', textAlign: 'center', marginTop: '2px'
        });
        btn.appendChild(icon);
        btn.appendChild(label);
        if (!isDismissed) {
            btn.addEventListener('mouseenter', function() { icon.style.background = 'rgba(37,37,37,0.8)'; });
            btn.addEventListener('mouseleave', function() { icon.style.background = 'var(--tux-v2-color-ui-shape-neutral-4, rgba(37,37,37,0.6))'; });
        }
        return btn;
    }

    // Extract feed index from React fiber tree
    function getFeedIndex(article) {
        var keys = Object.keys(article);
        var ref = null;
        for (var i = 0; i < keys.length; i++) {
            if (keys[i].startsWith('__reactFiber')) {
                ref = article[keys[i]];
                break;
            }
        }
        if (!ref || typeof ref.tag !== 'number') return -1;

        var parent = ref._return || ref.return;
        var level = 0;
        while (parent && level < 15) {
            if (parent.memoizedProps && typeof parent.memoizedProps.index === 'number') {
                return parent.memoizedProps.index;
            }
            parent = parent._return || parent.return;
            level++;
        }
        return -1;
    }

    // Collect items ONLY from feed API responses
    function collectFeedItems(obj, depth) {
        if (!obj || typeof obj !== 'object') return;
        if (depth === undefined) depth = 0;
        if (depth > 15) return;
        if (Array.isArray(obj)) {
            obj.forEach(function(v) { collectFeedItems(v, depth + 1); });
            return;
        }
        if (typeof obj.id === 'string' && /^\d{10,}$/.test(obj.id) &&
            obj.author && typeof obj.author === 'object' &&
            typeof obj.author.id === 'string' && /^\d{10,}$/.test(obj.author.id)) {
            if (!seenCache[obj.id]) {
                seenCache[obj.id] = true;
                feedItems.push({ itemId: obj.id, authorId: obj.author.id });
            }
        }
        Object.values(obj).forEach(function(v) { collectFeedItems(v, depth + 1); });
    }

    var _ssrSeeded = false;
    function seedFromSSR() {
        if (_ssrSeeded) return;
        _ssrSeeded = true;
        try {
            var el = document.getElementById('__UNIVERSAL_DATA_FOR_REHYDRATION__');
            if (el) collectFeedItems(JSON.parse(el.textContent));
            log('SSR seed: ' + feedItems.length + ' items');
        } catch(e) {}
    }

    function patchNetwork() {
        var FEED_PATTERNS = ['/recommend/item_list', '/reflow/recommend/item_list', '/preload/item_list'];

        var origFetch = window.fetch;
        window.fetch = function(input, init) {
            var url = typeof input === 'string' ? input : (input.url || '');
            var isFeed = FEED_PATTERNS.some(function(p) { return url.indexOf(p) !== -1; });
            return origFetch.apply(this, arguments).then(function(resp) {
                if (isFeed) {
                    var clone = resp.clone();
                    clone.text().then(function(t) {
                        try { var prev = feedItems.length; collectFeedItems(JSON.parse(t)); if (feedItems.length > prev) log('fetch feed +' + (feedItems.length - prev) + ' total=' + feedItems.length); } catch(e) {}
                    });
                }
                return resp;
            });
        };
        var origXHR = XMLHttpRequest.prototype.send;
        XMLHttpRequest.prototype.send = function() {
            var xhr = this;
            var url = xhr._url || '';
            var isFeed = FEED_PATTERNS.some(function(p) { return url.indexOf(p) !== -1; });
            xhr.addEventListener('load', function() {
                if (isFeed) {
                    try { var prev = feedItems.length; collectFeedItems(JSON.parse(xhr.responseText)); if (feedItems.length > prev) log('xhr feed +' + (feedItems.length - prev) + ' total=' + feedItems.length); } catch(e) {}
                }
            });
            // Still parse all responses for items (like button likes add data)
            xhr.addEventListener('load', function() {
                if (!isFeed) {
                    try { collectFeedItems(JSON.parse(xhr.responseText)); } catch(e) {}
                }
            });
            return origXHR.apply(this, arguments);
        };
    }

    function injectButtons() {
        if (processing) return;
        var now = Date.now();
        if (now - lastRun < 800) return;
        lastRun = now;
        processing = true;

        seedFromSSR();

        var likeBtns = document.querySelectorAll('[data-e2e="like-icon"]');
        for (var i = 0; i < likeBtns.length; i++) {
            (function() {
            var likeBtn = likeBtns[i];
            var article = likeBtn.closest('article');
            if (!article) return;

            var existing = article.querySelector('[data-e2e="not-interested-icon"]');
            if (existing && !existing.dataset.replacing) return;
            if (existing) existing.remove();

            // Get feed index from React fiber
            var feedIdx = getFeedIndex(article);
            if (feedIdx < 0 || feedIdx >= feedItems.length) return;

            var data = feedItems[feedIdx];
            if (!data) return;

            var shareBtn = article.querySelector('[data-e2e="share-icon"]');
            var musicLink = article.querySelector('[data-e2e="video-music"]');
            var parent = shareBtn ? shareBtn.parentElement : likeBtn.parentElement;
            if (!parent) return;

            var isDismissed = !!dismissed[data.itemId];
            var niBtn = createNotInterestedBtn(isDismissed);
            var capturedId = data.itemId;
            var capturedAuthor = data.authorId;

            if (!isDismissed) {
                niBtn.addEventListener('click', function(e) {
                    e.stopPropagation(); e.preventDefault();
                    if (niBtn.dataset.loading === '1') return;
                    niBtn.dataset.loading = '1';
                    niBtn.style.opacity = '0.5'; niBtn.style.pointerEvents = 'none';

                    log('CLICK idx=' + feedIdx + ' itemId=' + capturedId.slice(0,8) + '...');
                    sendNotInterested(capturedId, capturedAuthor).then(function(r) {
                        log('CLICK resp HTTP=' + r.status + ' ok=' + r.ok);
                        if (r.ok) {
                            dismissed[capturedId] = true;
                            showToast('Removed from feed');
                            article.style.opacity = '0.3';
                            article.style.transition = 'opacity 0.4s';
                            niBtn.dataset.replacing = '1';
                            niBtn.remove();
                        } else {
                            niBtn.style.opacity = '1'; niBtn.style.pointerEvents = 'auto'; niBtn.dataset.loading = '0';
                            showToast('Failed', true);
                        }
                    }).catch(function(e) {
                        log('CLICK err: ' + e);
                        niBtn.style.opacity = '1'; niBtn.style.pointerEvents = 'auto'; niBtn.dataset.loading = '0';
                        showToast('Network error', true);
                    });
                });
            }

            if (musicLink && musicLink.parentElement === parent) {
                parent.insertBefore(niBtn, musicLink);
            } else {
                parent.appendChild(niBtn);
            }
            })();
        }

        processing = false;
    }

    seedFromSSR();
    patchNetwork();
    injectButtons();

    var observer = new MutationObserver(function() {
        injectButtons();
    });
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });

    setInterval(injectButtons, 3000);
})();
