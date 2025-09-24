# BackForwardHistoryScrollbar

Adds a scrollbar to the Back/Forward right-click history menu in Firefox.

Sometimes the right-click history menu will get very long, especially when reading manga or similar stuff. When you then want to go back to the main site, you will have to do this in multiple hops because for some braindead reason or another the Firefox devs thought it would be a good idea to limit the history menu to 15 items.

This repo will remove this arbitrary limit and add a scrollbar to the history menu when it gets too long. That way you can go back to the very first page even if you are 100 pages deep.

This repo is based on the Firefox addon [BackForwardHistoryTweaks](https://github.com/vanowm/BackForwardHistoryTweaks), which unfortunately stopped working in Firefox 57.0.

## Installation

1. Install userChrome.js
    - Follow the instructions in [this repo](https://github.com/xiaoxiaoflood/firefox-scripts) (confirmed working) or [this repo](https://github.com/xiaoxiaoflood/firefox-scripts) (maybe)
1. Copy the `userChrome.js` file to the `<Firefox profile>/chrome` folder
    - Windows: `AppData/Roaming/Mozilla/Firefox/Profiles/<profile>/chrome`
1. You may have to delete the Firefox cache to force it to reload the file
    - Close all instances of Firefox, go to the Firefox cache folder (Windows: `AppData/Local/Mozilla/Firefox/Profiles/<profile>`) and delete its contents

## Bughunting

This section may help if a new version of Firefox breaks something.

1. Enable the [Firefox Browser Toolbox](https://firefox-source-docs.mozilla.org/devtools-user/browser_toolbox/index.html)
    - Open the devtools, click on the three dots in the top right corner, open the settings, go to the advanced settings section and enable the `Enable browser chrome and add-on debugging toolboxes` and `Enable remote debugging`
1. Open the browser toolbox in the three bar menu -> Developer -> Browser Toolbox and accept the incoming connection
1. Open the debugger tab and look for the `userChrome.js` file under the `file://` heading
1. You can then set breakpoints and step through the code when you open the history menu
1. You can also search for the original `FillHistoryMenu` function and see if you spot any important differences

## Compatibility

**Firefox 143.0+**

Earlier versions may also work, but v143.0 changed the way the icons are handled internally, so they may show up blank in earlier versions.

## Known Bugs

Sometimes Firefox refuses to open the menu the very first time it is opened. Just right click on the button to open the menu again if this happens.
I could not find the reason for this, and it happens very infrequently.
