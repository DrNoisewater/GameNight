# Setting up Game Night: server (Portainer) and LG webOS TV

## Part 1: Run the server in Portainer

1. **Find your server's LAN IP address.** Your router's device list shows it, or run `hostname -I` on the server and use the first address. It looks like `192.168.1.50`.
2. In Portainer, open your environment (usually **local**), then go to **Stacks → + Add stack**.
3. **Name:** `gamenight`
4. **Build method:** **Web editor**. Paste this in, and change `192.168.1.50` to your server's IP:

   ```yaml
   services:
     gamenight:
       image: ghcr.io/drnoisewater/gamenight:latest
       container_name: gamenight
       restart: unless-stopped
       ports:
         - "8080:8080"
       environment:
         - PUBLIC_URL=http://192.168.1.50:8080
       labels:
         - com.centurylinklabs.watchtower.enable=true

     watchtower:
       image: nickfedor/watchtower:latest
       container_name: gamenight-watchtower
       restart: unless-stopped
       volumes:
         - /var/run/docker.sock:/var/run/docker.sock
       environment:
         - WATCHTOWER_LABEL_ENABLE=true
         - WATCHTOWER_CLEANUP=true
         - WATCHTOWER_POLL_INTERVAL=300
   ```

5. Click **Deploy the stack**. The first download takes a minute or two.
6. **Check it:** on any computer or phone on your Wi-Fi, open `http://<server-ip>:8080/api/version`. It should show the version number, for example `{"version":"1.0.8"}`.

Notes:
- If something else already uses port 8080, change both `"8080:8080"` to `"8081:8080"` and `PUBLIC_URL` to `:8081`.
- `PUBLIC_URL` is what the QR code on the TV points to. If phones can't open the QR link, this address is wrong.
- Updates install themselves. Watchtower checks GitHub every 5 minutes and restarts Game Night when there's a new version. The TV app doesn't need updating for new games.

## Part 2: Put the Game Night app on the TV (rooted webOS with Homebrew Channel)

The TV app is a small launcher. It opens the Game Night TV screen from your server and remembers the address.

**Get the app file:** `http://<server-ip>:8080/webos/gamenight-tv.ipk` (once the server is running). It's also in this repo at `public/webos/gamenight-tv.ipk`.

### Option A: webOS Dev Manager (easiest, uses a PC)

1. On a Windows, Mac or Linux PC, install **webOS Dev Manager** from https://github.com/webosbrew/dev-manager-desktop/releases
2. On the TV, open **Homebrew Channel → Settings** and make sure **SSH Server** is on. The default login is user `root`, password `alpine`.
3. In Dev Manager, add a device: enter the TV's IP address (TV **Settings → Network → Wi-Fi/Wired → Advanced**). Choose the **rooted** device type and log in with `root` / `alpine`.
4. Go to the **Apps** tab, click **Install**, and pick `gamenight-tv.ipk`.
5. **Game Night** now shows up in the TV's app list.

### Option B: SSH, no extra software

From any computer on the same network:

```sh
ssh root@<tv-ip>          # password: alpine (unless you changed it)
curl -o /tmp/gamenight-tv.ipk http://<server-ip>:8080/webos/gamenight-tv.ipk
luna-send-pub -i 'luna://com.webos.appInstallService/dev/install' '{"id":"com.ares.defaultName","ipkUrl":"/tmp/gamenight-tv.ipk","subscribe":true}'
```

Wait until the output says `"installed"`, then press **Ctrl+C**. If the TV doesn't have `curl`, use `wget -O /tmp/gamenight-tv.ipk <same url>`.

### First launch

1. Open **Game Night** from the TV's apps.
2. It tries `http://192.168.1.50:8080`. If your server's address is different, press **OK** on the remote within 3 seconds, type the address (for example `192.168.1.77:8080`), and press **Enter**. It remembers the address from then on.
3. The TV shows the lobby and a QR code. Everyone on your Wi-Fi scans it with their phone camera (iPhone or Android) and plays in the browser. No app is needed on the phones.

### Using the remote

- **Arrows + OK:** move around and select. The Magic Remote pointer works too.
- **Back:** pauses during a game, and closes menus otherwise.
- **Home:** leaves the app. The game keeps running on the server, and phones stay connected.

## Troubleshooting

- **The TV app says it can't reach the server:** check that `http://<server-ip>:8080/api/version` opens on a phone, and that the TV is on the same network.
- **The QR code opens a page that doesn't load:** `PUBLIC_URL` in the stack is wrong. Fix it in Portainer (**Stacks → gamenight → Editor → Update the stack**).
- **The TV page loads but stays blank:** restart the app once. Older TVs (like the LG CX, webOS 5) automatically get a compatibility version of the page; if it's still blank, tell Claude your TV model.

## Other TVs in the house

- **LG OLED65CX (2020, webOS 5):** fully supported through the TV app above. It gets the compatibility version automatically.
- **Samsung QN65Q60T (2020):** no app needed. Open the TV's **Internet** browser and go to `http://<server-ip>:8080/tv.html`, then bookmark it. It should get the same compatibility version as the LG, but it hasn't been tried yet.
- **Samsung UN55JU6500 (2015):** its browser is too old to run Game Night. Plug in a laptop, a Fire TV / Chromecast stick, or anything else with a modern browser, and open the same address.
