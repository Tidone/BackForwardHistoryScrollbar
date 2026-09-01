// userChrome.js

userChrome.ignoreCache = true;

Services.prefs.getBranch("browser.sessionhistory.").setIntPref("max_entries", 999998);
Services.prefs.getBranch("browser.sessionstore.").setIntPref("max_serialize_back", 999998);

function FillHistoryMenu(event) {
    let aParent = event.target;

    let type = 3;

    //to calculate proper height, we must reset the view of the popup to default
    aParent.removeAttribute("scrollbars");
    aParent.style.maxHeight = "";

    //TMP compatibility replaced all entry.title with TMP_Places.getTitleFromBookmark(entry.URI.spec)
    function TMP_compat(e) {
        return "TMP_Places" in window && "getTitleFromBookmark" in window.TMP_Places ? window.TMP_Places.getTitleFromBookmark(e.url, e.title) : e.title || e.url;
    }
    // Remove old entries if any
    let children = aParent.children;
    for (var i = children.length - 1; i >= 0; --i) {
        if (children[i].hasAttribute("index"))
            aParent.removeChild(children[i]);
    }

    const MAX_HISTORY_MENU_ITEMS = 999999;
    //  const MAX_HISTORY_MENU_ITEMS = 15;

    const tooltipBack = gNavigatorBundle.getString("tabHistory.goBack");
    //const tooltipCurrent = gNavigatorBundle.getString("tabHistory.current");
    const tooltipForward = gNavigatorBundle.getString("tabHistory.goForward");
    var numTotal = 0;
    function updateSessionHistory(sessionHistory, initial) {
        let count = sessionHistory.entries.length;
        if (!initial) {
            if (count <= 1 && !aParent.hasAttribute("hide")) {
                // if there is only one entry now, close the popup.
                //        aParent.hidePopup();
                return;
            } else if (!aParent.parentNode.open && !aParent.hasAttribute("hide")) {
                // if the popup wasn't open before, but now needs to be, reopen the menu.
                // It should trigger FillHistoryMenu again.
                aParent.parentNode.open = true;
                return;
            }
        }
        let index = sessionHistory.index;
        numTotal = count;

        if (numTotal <= 1 || !numTotal)
            return false;

        let num = "",
            numBefore = "",
            numAfter = "",
            total = "",
            j,
            maxHeight = 0,
            //maxWidth = 0,
            n = 0,
            numAdded = 0;

        let half_length = Math.floor(MAX_HISTORY_MENU_ITEMS / 2);
        let start = Math.max(index - half_length, 0);
        let end = Math.min(start == 0 ? MAX_HISTORY_MENU_ITEMS : index + half_length + 1, count);
        if (end == count) {
            start = Math.max(count - MAX_HISTORY_MENU_ITEMS, 0);
        }

        let existingIndex = 0;
        if (end - start > MAX_HISTORY_MENU_ITEMS)
            --end;

        if (true) {
            j = end - 1;
        }
        else {
            let startBackup = start;
            start = end;
            end = startBackup;
            j = end;
        }

        // Modern Firefox scrollbar fix (enforces visibility)
        aParent.setAttribute("scrollbars", "true");
        aParent.style.setProperty("overflow-y", "auto", "important");
        aParent.style.setProperty("scrollbar-width", "auto", "important"); 

        try {
            // Apply to the modern Shadow DOM container if it exists
            if (aParent.shadowRoot) {
                let shadowBox = aParent.shadowRoot.querySelector('[part="arrowscrollbox"], scrollbox, .popup-internal-box');
                if (shadowBox) {
                    shadowBox.style.setProperty("overflow-y", "auto", "important");
                    shadowBox.style.setProperty("scrollbar-width", "auto", "important");
                }
            }
            
            // Keep legacy fallback to prevent errors on older configurations
            if (aParent._scrollBox && aParent._scrollBox.scrollbox) {
                aParent._scrollBox.scrollbox.style.setProperty("overflow-y", "auto", "important");
                aParent._scrollBox.scrollbox.style.setProperty("scrollbar-width", "auto", "important");
                if (aParent._scrollBox._scrollButtonUp) {
                    aParent._scrollBox._scrollButtonUp.style.display = "none";
                }
            }
        } catch (e) {
            console.error("Scrollbar style update failed:", e);
        }

        do {
            let tooltip,
                noadd = false;
            let entry = sessionHistory.entries[j];
            let uri = entry.url;
            if (uri == "about:privatebrowsing")
                continue;

            let item = existingIndex < children.length ?
                children[existingIndex] : document.createXULElement("menuitem");

            item.setAttribute("uri", uri);
            //      item.setAttribute("label", entry.title || uri);
            item.setAttribute("index", j);

            // Cache this so that gotoHistoryIndex doesn't need the original index
            item.setAttribute("historyindex", j - index);
            //      if (j != index) {
            if (true || j != index) {
                try {
                    //FF 27+
                    let entryURI = BrowserUtils.makeURI(entry.url, entry.charset, null);
                    PlacesUtils.favicons.getFaviconURLForPage(entryURI, function (aURI) {
                        if (aURI) {
                            let iconURL = PlacesUtils.favicons.getFaviconLinkForIcon(aURI).spec;
                            item.style.listStyleImage = "url(" + iconURL + ")";
                        }
                    });
                }
                catch (e) {
                    item.style.setProperty(
                        "--menuitem-icon",
                        `url(page-icon:${CSS.escape(uri)})`
                    );
                }
            }

            if (j < index) {
                numAdded++;
                item.className = "unified-nav-back menuitem-iconic menuitem-with-favicon";
                //        item.setAttribute("tooltiptext", tooltipBack);
                tooltip = tooltipBack;
            } else if (j == index) {
                numAdded++;
                if (true) {
                    item.className = "unified-nav-current menuitem-iconic menuitem-with-favicon";
                    item.setAttribute("current", true);
                }
                else {
                    item.setAttribute("type", "radio");
                    item.setAttribute("checked", "true");
                    item.className = "unified-nav-current";
                }
                aParent.selectedItem = item;
                aParent.selectedIndex = index;
                //tooltip = tooltipCurrent;

                //        item.setAttribute("tooltiptext", tooltipCurrent);
            } else {
                numAdded++;
                item.className = "unified-nav-forward menuitem-iconic menuitem-with-favicon";
                //        item.setAttribute("tooltiptext", tooltipForward);
                tooltip = tooltipForward;
            }

            item._label = TMP_compat(entry) || uri;
            item._label2 = uri;

            item.title = TMP_compat(entry) || uri
            item._label = numBefore + item._label + numAfter;
            item._label2 = numBefore + item._label2 + numAfter;
            item.setAttribute("label", item._label);
            item.setAttribute("crop", "none");
            let tt = uri;
            item.setAttribute("tooltiptext", tt);
            if (noadd)
                continue;

            if (!item.parentNode) {
                aParent.appendChild(item);
            }
            if (++n <= 16)
                maxHeight = aParent.getBoundingClientRect().height;

            //maxWidth = aParent.getBoundingClientRect().width;

            existingIndex++;
        }
        while (--j >= start);

        if (count > 16)
            aParent.style.maxHeight = maxHeight + "px";
        else
            aParent.style.maxHeight = "";

        //aParent.style.maxWidth = maxWidth*2 + "px";

        let item = (end - index - 1) + Math.floor(16 / 2);

        if (item > count - 1)
            item = (end) - 1;

        //if (aParent.boxObject.firstChild)
        //	try{aParent.boxObject.firstChild.ensureElementIsVisible(aParent.children[item])}catch(e){};

        if (!initial) {
            let existingLength = children.length;
            while (existingIndex < existingLength) {
                aParent.removeChild(aParent.lastElementChild);
                existingIndex++;
            }
        }
        return true;
    }

    let sessionHistory;

    sessionHistory = SessionStore.getSessionHistory(gBrowser.selectedTab, updateSessionHistory);

    if (!sessionHistory) {
        if (aParent.hasAttribute("hide"))
            popuphidden(aParent);

        return false;
    }
    // don't display the popup for a single item
    if (sessionHistory.entries.length <= 1) {
        if (aParent.hasAttribute("hide"))
            popuphidden(aParent);
        return false;
    }

    return updateSessionHistory(sessionHistory, true);
}//FillHistoryMenu()
