// userChrome.js

userChrome.ignoreCache = true;
userChrome.import("*", "UChrm");

Services.prefs.getBranch("browser.sessionhistory.").setIntPref("max_entries", 999998);
Services.prefs.getBranch("browser.sessionstore.").setIntPref("max_serialize_back", 999998);

// Copy of the current upstream FillHistoryMenu (browser/base/content/browser.js).
// Everything that differs from upstream is tagged "MOD:" so the changes are easy
// to re-apply if Firefox changes the original function again.
function FillHistoryMenu(event) {
    let parent = event.target;

    // MOD: number of rows that are visible before the menu starts to scroll
    const VISIBLE_HISTORY_MENU_ITEMS = 16;

    // Lazily add the hover listeners on first showing and never remove them
    if (!parent.hasStatusListener) {
        // Show history item's uri in the status bar when hovering, and clear on exit
        parent.addEventListener("DOMMenuItemActive", function (aEvent) {
            // Only the current page should have the checked attribute, so skip it
            if (!aEvent.target.hasAttribute("checked")) {
                XULBrowserWindow.setOverLink(aEvent.target.getAttribute("uri"));
            }
        });
        parent.addEventListener("DOMMenuItemInactive", function () {
            XULBrowserWindow.setOverLink("");
        });

        parent.hasStatusListener = true;
    }

    // MOD: the popup element is reused, so drop the height limit from the last
    // opening. Otherwise the measurement below would be distorted.
    parent.style.maxHeight = "";
    parent.style.boxSizing = "";

    // Remove old entries if any
    let children = parent.children;
    for (var i = children.length - 1; i >= 0; --i) {
        if (children[i].hasAttribute("index")) {
            parent.removeChild(children[i]);
        }
    }

    // MOD: effectively unlimited (upstream: 15)
    const MAX_HISTORY_MENU_ITEMS = 999999;

    const tooltipBack = gNavigatorBundle.getString("tabHistory.goBack");
    const tooltipCurrent = gNavigatorBundle.getString("tabHistory.reloadCurrent");
    const tooltipForward = gNavigatorBundle.getString("tabHistory.goForward");

    // MOD: Tab Mix Plus compatibility - prefer the bookmark title if TMP is installed
    function getEntryTitle(entry, uri) {
        return "TMP_Places" in window && "getTitleFromBookmark" in window.TMP_Places
        ? window.TMP_Places.getTitleFromBookmark(uri, entry.title) || uri
        : entry.title || uri;
    }

    // MOD: give the popup a real scrollbar instead of Firefox's up/down arrow buttons.
    // A menupopup is <menupopup> -> (shadow) <arrowscrollbox> -> (shadow) <scrollbox>,
    // and the inner <scrollbox> is the element that actually scrolls.
    // Known limitation: dragging the resulting native scrollbar thumb toward the top
    // can make it flicker/jump to position 0 for a single frame before snapping back.
    // Verified this isn't caused by anything here or in arrowscrollbox.js/menupopup.js
    // (no JS ever calls scrollTop=/scrollBy()/scrollTo() when it happens) - it's a
    // native thumb-drag glitch from putting a draggable scrollbar on a XUL popup, a
    // configuration Firefox itself never does (it always uses the arrow buttons we're
    // replacing here instead). Left as-is; purely cosmetic, self-corrects instantly.
    function enableMenuScrollbar(popup) {
        let arrowScrollbox =
        popup.scrollBox ||
        popup._scrollBox ||
        popup.shadowRoot?.querySelector("arrowscrollbox");
        let innerBox =
        arrowScrollbox?.scrollbox ||
        arrowScrollbox?.shadowRoot?.querySelector("scrollbox, [part=scrollbox]");

        // Only style ONE element, otherwise nested scrollbars can appear
        let scroller = innerBox || arrowScrollbox || popup;
        scroller.style.setProperty("overflow-y", "auto", "important");
        scroller.style.setProperty("scrollbar-width", "auto", "important");

        // MOD: menupopup.js's on_DOMMenuItemActive compares the highlighted item's
        // rect against _scrollButtonUp/_scrollButtonDown.getBoundingClientRect() on
        // every hover, and nudges the scroll position to keep the item clear of the
        // (real, visible-arrows) buttons. With our buttons hidden this check has
        // nothing meaningful to compare against: with "display: none" the buttons'
        // rect is all zeros, which made the check scroll the popup to the bottom on
        // every hover; even a zero-*size*-but-still-in-flow button leaves the rect
        // right at the top/bottom edge, which flip-flopped against an in-progress
        // scrollbar drag near the ends of the list. Since our arrows never actually
        // overlap anything, just disable that compensation outright instead of
        // chasing button geometry. See toolkit/content/customElements.js's
        // handleEvent(), which dispatches to "on_" + event.type by property lookup,
        // so this instance override shadows the class's prototype method.
        popup.on_DOMMenuItemActive = function () {};

        // The arrows are redundant next to a scrollbar and eat space from the rows
        let buttons =
        arrowScrollbox?.shadowRoot?.querySelectorAll(
            "#scrollbutton-up, #scrollbutton-down, [part^=scrollbutton]"
        ) ?? [];
        for (let button of buttons) {
            button.style.setProperty("display", "none", "important");
        }
    }

    function updateSessionHistory(sessionHistory, initial, ssInParent) {
        let count = ssInParent
        ? sessionHistory.count
        : sessionHistory.entries.length;

        if (!initial) {
            if (count <= 1) {
                // if there is only one entry now, close the popup.
                parent.hidePopup();
                return;
            } else if (parent.id != "backForwardMenu" && !parent.parentNode.open) {
                // if the popup wasn't open before, but now needs to be, reopen the menu.
                // It should trigger FillHistoryMenu again. This might happen with the
                // delay from click-and-hold menus but skip this for the context menu
                // (backForwardMenu) rather than figuring out how the menu should be
                // positioned and opened as it is an extreme edgecase.
                parent.parentNode.open = true;
                return;
            }
        }

        // MOD
        enableMenuScrollbar(parent);

        let index = sessionHistory.index;
        let half_length = Math.floor(MAX_HISTORY_MENU_ITEMS / 2);
        let start = Math.max(index - half_length, 0);
        let end = Math.min(
            start == 0 ? MAX_HISTORY_MENU_ITEMS : index + half_length + 1,
            count
        );
        if (end == count) {
            start = Math.max(count - MAX_HISTORY_MENU_ITEMS, 0);
        }

        let existingIndex = 0;

        // MOD: rows added so far, and the popup height with the first
        // VISIBLE_HISTORY_MENU_ITEMS rows in it
        let shownItems = 0;
        let visibleHeight = 0;

        for (let j = end - 1; j >= start; j--) {
            let entry = ssInParent
            ? sessionHistory.getEntryAtIndex(j)
            : sessionHistory.entries[j];
            // Explicitly check for "false" to stay backwards-compatible with session histories
            // from before the hasUserInteraction was implemented.
            if (
                BrowserUtils.navigationRequireUserInteraction &&
                entry.hasUserInteraction === false &&
                // Always list the current and last navigation points.
                j != end - 1 &&
                j != index
            ) {
                continue;
            }
            let uri = ssInParent ? entry.URI.spec : entry.url;

            // MOD: never list the private browsing landing page
            if (uri == "about:privatebrowsing") {
                continue;
            }

            let item =
            existingIndex < children.length
            ? children[existingIndex]
            : document.createXULElement("menuitem");

            item.setAttribute("uri", uri);
            item.setAttribute("label", getEntryTitle(entry, uri)); // MOD
            item.setAttribute("crop", "none"); // MOD: show full titles
            item.setAttribute("index", j);

            // Cache this so that BrowserCommands.gotoHistoryIndex doesn't need the
            // original index
            item.setAttribute("historyindex", j - index);

            if (j != index) {
                // Use --menuitem-icon rather than the image attribute in order to
                // allow CSS to override this.
                item.style.setProperty(
                    "--menuitem-icon",
                    `url(page-icon:${CSS.escape(uri)})`
                );
            }

            if (j < index) {
                item.className =
                "unified-nav-back menuitem-iconic menuitem-with-favicon";
                    item.setAttribute("tooltiptext", tooltipBack);
            } else if (j == index) {
                item.setAttribute("type", "radio");
                item.setAttribute("checked", "true");
                item.className = "unified-nav-current";
                item.setAttribute("tooltiptext", tooltipCurrent);
            } else {
                item.className =
                "unified-nav-forward menuitem-iconic menuitem-with-favicon";
                item.setAttribute("tooltiptext", tooltipForward);
            }

            if (!item.parentNode) {
                parent.appendChild(item);
            }

            existingIndex++;

            // MOD: measure the popup while it holds exactly the first N rows
            if (++shownItems <= VISIBLE_HISTORY_MENU_ITEMS) {
                visibleHeight = parent.getBoundingClientRect().height;
            }
        }

        // MOD: cap the popup at N rows; everything beyond that scrolls.
        // If the measurement failed (0), leave the height alone: the menu then
        // simply grows up to the screen height and scrolls from there.
        if (shownItems > VISIBLE_HISTORY_MENU_ITEMS && visibleHeight > 0) {
            // getBoundingClientRect() is the border-box height, so make max-height match
            parent.style.boxSizing = "border-box";
            parent.style.maxHeight = visibleHeight + "px";
        }

        if (!initial) {
            let existingLength = children.length;
            while (existingIndex < existingLength) {
                parent.removeChild(parent.lastElementChild);
                existingIndex++;
            }
        }
    }

    // If session history in parent is available, use it. Otherwise, get the session history
    // from session store.
    let sessionHistory = gBrowser.selectedBrowser.browsingContext.sessionHistory;
    if (sessionHistory?.count) {
        // Don't show the context menu if there is only one item.
        if (sessionHistory.count <= 1) {
            event.preventDefault();
            return;
        }

        updateSessionHistory(sessionHistory, true, true);
    } else {
        sessionHistory = SessionStore.getSessionHistory(
            gBrowser.selectedTab,
            updateSessionHistory
        );
        updateSessionHistory(sessionHistory, true, false);
    }
}
