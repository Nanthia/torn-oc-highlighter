# Torn OC Role Highlighter

Tampermonkey userscript for Torn City Organized Crimes 2.0.

**Install:** [click here to install](https://raw.githubusercontent.com/Nanthia/torn-oc-highlighter/main/torn-oc-role-highlighter.user.js) (needs the [Tampermonkey](https://www.tampermonkey.net/) extension). Tampermonkey will offer to install it. It updates itself when the `@version` number goes up.

Direct link: `https://raw.githubusercontent.com/Nanthia/torn-oc-highlighter/main/torn-oc-role-highlighter.user.js`

**Faction numbers:** they live in a shared Google Sheet that the script reads every time the page loads, so editing the sheet updates everyone with no reinstall. Players can still override a number locally in the script's settings.

To change a number: edit the sheet (columns `crime, level, role, min`; `rest` covers any role not listed). Changes can take a few minutes to reach players because Google caches the export. `config.json` in this repo is a backup of the same data.

## Credits

Built by Nanthia, with help from UnicornKitty.
