# Torn OC Role Highlighter

Tampermonkey userscript for Torn City Organized Crimes 2.0.

**Install:** open `torn-oc-role-highlighter.user.js` on GitHub, click **Raw**, and Tampermonkey offers to install it. It updates itself when the `@version` number goes up.

**Faction numbers:** `config.json` holds the minimum CPR per crime and role. The script reads it every time the page loads, so editing this file updates everyone with no reinstall. Players can still override a number locally in the script's settings.

To change a number: edit `config.json`, bump `version`, commit. Changes can take a few minutes to reach players because GitHub caches raw files.
