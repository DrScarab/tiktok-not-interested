// ==UserScript==
// @name         TikTok Not Interested Button
// @version      16.0
// @description  Adds a direct "Not Interested" button to the action bar of videos that triggers TikTok's own native Not interested flow and removes the video from the feed.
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

    var BTN_SELECTOR = '[data-e2e="not-interested-icon"]';
    var MENU_ITEM_SELECTOR = '[data-e2e="more-menu-popover_not-interested"]';

    function log() {
        var args = Array.prototype.slice.call(arguments);
        console.log.apply(console, ['[NI]'].concat(args));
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
        setTimeout(function() {
            t.style.transition = 'opacity 0.3s';
            t.style.opacity = '0';
            setTimeout(function() { t.remove(); }, 300);
        }, 2500);
    }

    function findVisibleMenuItem() {
        var items = document.querySelectorAll(MENU_ITEM_SELECTOR);
        for (var i = 0; i < items.length; i++) {
            var r = items[i].getBoundingClientRect();
            if (r.width > 0 && r.height > 0) return items[i];
        }
        return null;
    }

    function createNotInterestedBtn() {
        var btn = document.createElement('div');
        btn.setAttribute('role', 'button');
        btn.setAttribute('tabindex', '0');
        btn.setAttribute('aria-label', 'Not interested');
        btn.setAttribute('data-e2e', 'not-interested-icon');
        Object.assign(btn.style, {
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', userSelect: 'none', flexShrink: '0', padding: '2px 0', opacity: '1'
        });
        var icon = document.createElement('span');
        Object.assign(icon.style, {
            width: '32px', height: '32px', borderRadius: '50%',
            background: 'var(--tux-v2-color-ui-shape-neutral-4, rgba(37,37,37,0.6))',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '16px', lineHeight: '1', transition: 'background 0.2s'
        });
        icon.textContent = '\uD83E\uDD2E'; // 🤮
        var label = document.createElement('strong');
        label.textContent = 'Not interested';
        Object.assign(label.style, {
            color: 'rgba(255,255,255,0.75)',
            fontSize: '12px', fontWeight: '600', lineHeight: '18px', textAlign: 'center', marginTop: '2px'
        });
        btn.appendChild(icon);
        btn.appendChild(label);
        btn.addEventListener('mouseenter', function() { icon.style.background = 'rgba(37,37,37,0.8)'; });
        btn.addEventListener('mouseleave', function() { icon.style.background = 'var(--tux-v2-color-ui-shape-neutral-4, rgba(37,37,37,0.6))'; });
        return btn;
    }

    // Trigger TikTok's own "Not interested" action: open the video's native
    // three-dot menu and click its native "Not interested" menu item. That
    // runs TikTok's normal backend request AND removes the video from the feed.
    function triggerNativeNotInterested(article) {
        return new Promise(function(resolve, reject) {
            var existingItem = findVisibleMenuItem();
            if (existingItem) {
                existingItem.click();
                resolve();
                return;
            }

            var moreBtn = article.querySelector('[data-e2e="more-menu-icon"]');
            if (!moreBtn) {
                reject(new Error('native more-menu button not found'));
                return;
            }
            moreBtn.click();

            var attempts = 0;
            var timer = setInterval(function() {
                attempts++;
                var menuItem = findVisibleMenuItem();
                if (menuItem) {
                    clearInterval(timer);
                    menuItem.click();
                    resolve();
                } else if (attempts >= 60) { // 60 * 50ms = 3s
                    clearInterval(timer);
                    reject(new Error('native Not interested option did not appear'));
                }
            }, 50);
        });
    }

    function resetBtn(btn) {
        btn.dataset.loading = '0';
        btn.style.opacity = '1';
        btn.style.pointerEvents = 'auto';
    }

    function injectButtons() {
        var articles = document.querySelectorAll('article');
        for (var i = 0; i < articles.length; i++) {
            (function(article) {
                if (article.querySelector(BTN_SELECTOR)) return;

                var shareBtn = article.querySelector('[data-e2e="share-icon"]');
                var likeBtn = article.querySelector('[data-e2e="like-icon"]');
                if (!shareBtn && !likeBtn) return;
                if (!article.querySelector('[data-e2e="more-menu-icon"]')) return;

                var parent = shareBtn ? shareBtn.parentElement : likeBtn.parentElement;
                if (!parent) return;
                var musicLink = article.querySelector('[data-e2e="video-music"]');

                var niBtn = createNotInterestedBtn();
                niBtn.addEventListener('click', function(e) {
                    e.stopPropagation();
                    e.preventDefault();
                    if (niBtn.dataset.loading === '1') return;
                    niBtn.dataset.loading = '1';
                    niBtn.style.opacity = '0.5';
                    niBtn.style.pointerEvents = 'none';

                    log('triggering native Not interested');
                    triggerNativeNotInterested(article).then(function() {
                        log('native Not interested clicked');
                        // TikTok removes the article from the feed itself.
                        // If it is still around later (e.g. last item), re-enable.
                        setTimeout(function() {
                            if (document.contains(article)) resetBtn(niBtn);
                        }, 5000);
                    }).catch(function(err) {
                        log('failed: ' + err.message);
                        resetBtn(niBtn);
                        showToast('Not interested failed: ' + err.message, true);
                    });
                });
                niBtn.addEventListener('keydown', function(e) {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        e.stopPropagation();
                        niBtn.click();
                    }
                });

                if (musicLink && musicLink.parentElement === parent) {
                    parent.insertBefore(niBtn, musicLink);
                } else {
                    parent.appendChild(niBtn);
                }
            })(articles[i]);
        }
    }

    injectButtons();

    var observer = new MutationObserver(function() {
        injectButtons();
    });
    if (document.body) {
        observer.observe(document.body, { childList: true, subtree: true });
    }

    setInterval(injectButtons, 3000);
})();
