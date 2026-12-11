# Cafe bar Sloboda — website

## Folders

```
SLOBODA FINAL/
├── README.md          this file: folders and how to run
├── KONCEPT.md         the page concept, section by section
├── assets/            shared by every page
│   └── fonts/
│       ├── fonts.css                     @font-face for the whole site
│       └── neue-haas-grotesk-display/    font files (currently TRIAL)
├── kokteli/           cocktail menu section
│   ├── index.html
│   ├── kokteli.css
│   ├── kokteli-data.js   names, prices, ingredients, colours: edit here
│   ├── fluid.js          the fluid background shader
│   ├── glasses.js        glass silhouettes the fluid shows through
│   └── app.js            scrolling, text, navigation
├── tools/
│   └── serve.py       local server, caching off
└── .claude/launch.json   starts tools/serve.py from the Claude app
```

Rules:
- Anything more than one section uses goes in `assets/` (fonts, logo, icons).
- Each section of the site gets its own folder, like `kokteli/`.
- Folder and file names: lower case, words joined with `-`, no spaces.

## Run it locally

```powershell
python "C:\PROJEKTI\klijenti\SLOBODA FINAL\tools\serve.py"
```

Then open http://localhost:5190/kokteli/ — caching is off, so a normal reload always shows the latest files.

### On your phone

```powershell
python "C:\PROJEKTI\klijenti\SLOBODA FINAL\tools\serve.py" --lan
```

The window prints the phone address (like `http://192.168.64.107:5190/kokteli/`). Open it in Safari with the phone on the same Wi-Fi. The Claude app's server already starts with `--lan`.

- The address can change when the router hands out a new one: the server prints the current one each time it starts.
- Windows Firewall must allow Python on **private** networks, and the Wi-Fi must be set to **Private** in Windows settings (Network & internet → Wi-Fi → the network → Network profile type).
- Use `--lan` only on your own network, never on public Wi-Fi.
- Note: on 2026-12-10 Windows Firewall was found switched off on all profiles on this PC, so it was not what blocked the phone. The rule below only matters once the firewall is on again.
- Done on this PC on 2026-12-10: Wi-Fi `T-2_0fca1e` set to Private, and an inbound firewall rule `Sloboda dev server (Python, port 5190)` added (TCP 5190, private networks only). To undo the rule, run as admin: `Remove-NetFirewallRule -DisplayName 'Sloboda dev server (Python, port 5190)'`

## Before going live

- Replace the TRIAL font files with the licensed web files (.woff2) and update the paths in `assets/fonts/fonts.css`.
