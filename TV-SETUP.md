# Game Night: install guide

There are three parts: the server (Portainer), the LG TV app, then playing. Allow about 20 minutes.

**Before you start, write down two things:**
- **Server IP:** the home server's address on your network. Your router's device list shows it, or run `hostname -I` on the server and use the first address, for example `192.168.1.77`.
- **Port:** use `8080`, unless something else already uses it (step 1.2), then use `8081`.

Wherever these steps say `SERVER:PORT`, put in your two values, for example `192.168.1.77:8081`.

---

## Part 1: Server (Portainer)

**1.1** Open Portainer in your browser and click your environment (usually **local**).

**1.2** Click **Containers** and look at the **Published Ports** column. If `8080` is listed for another container, your port is `8081`. Check that `8081` isn't listed either; if it is, pick another unused number, like `8090`.

**1.3** Click **Stacks** in the left menu, then **+ Add stack**.

**1.4** **Name:** `gamenight`

**1.5** **Build method:** **Web editor**. Paste the text below, then change **both** places marked `CHANGE`:

```yaml
services:
  gamenight:
    image: ghcr.io/drnoisewater/gamenight:latest
    container_name: gamenight
    restart: unless-stopped
    ports:
      - "8080:8080"              # CHANGE the FIRST 8080 to your port (e.g. "8081:8080"). Leave the second one.
    environment:
      - PUBLIC_URL=http://192.168.1.50:8080   # CHANGE to http://SERVER:PORT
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

**1.6** Scroll down and click **Deploy the stack**. Wait until both containers show **running**. The first time takes a minute or two.

**1.7** Test it: on your phone (on the home Wi-Fi), open `http://SERVER:PORT/api/version`. You should see something like `{"version":"1.0.8"}`. If you don't, see Troubleshooting.

From now on the server updates itself. Watchtower checks for a new version every 5 minutes, so you never redo Part 1.

---

## Part 2: LG TV app (LG OLED65CX, already rooted with Homebrew Channel)

### 2.1 Turn on SSH on the TV
1. On the TV, open the **Homebrew Channel** app.
2. Open **Settings** (the gear icon).
3. Turn on **SSH Server**. Leave everything else as it is.
4. Find the TV's IP address: TV **Settings → All Settings → Network → (Wi-Fi or Wired) Connection → Advanced Settings**. Write it down as **TV IP**.

### 2.2 Download the app file on a PC
On a Windows, Mac or Linux PC on the home network, open `http://SERVER:PORT/webos/gamenight-tv.ipk` in a browser. It saves `gamenight-tv.ipk` to your Downloads folder.

### 2.3 Install it with webOS Dev Manager
1. On the same PC, go to https://github.com/webosbrew/dev-manager-desktop/releases, download the installer for your system from the newest release's **Assets**, and install it.
2. Open **webOS Dev Manager** and click **Add device**.
3. Fill in:
   - **Name:** `LG CX`
   - **Address / host:** the **TV IP**
   - **Port:** `22`
   - **Connection type:** **Rooted** (or "root"), **not** Developer Mode
   - **Username:** `root`
   - **Password:** `alpine` (the Homebrew Channel default, unless you changed it)
4. Save. The device should show as connected.
5. Open the **Apps** tab, click **Install** (the + or upload button), and choose `gamenight-tv.ipk` from Downloads.
6. Wait for it to finish. **Game Night** now appears in the TV's app list (Home button, then scroll to the end of the row). You can move it to the front with the remote: press and hold OK on it.

<details>
<summary>No Dev Manager? Install over SSH instead</summary>

From a terminal on the PC (Windows: PowerShell):

```sh
ssh root@TV-IP
```

Type `yes` if asked, then the password `alpine`. Then, on the TV:

```sh
curl -o /tmp/gamenight-tv.ipk http://SERVER:PORT/webos/gamenight-tv.ipk
luna-send-pub -i 'luna://com.webos.appInstallService/dev/install' '{"id":"com.ares.defaultName","ipkUrl":"/tmp/gamenight-tv.ipk","subscribe":true}'
```

When the output shows `"installed"`, press **Ctrl+C**, then type `exit`.
</details>

### 2.4 First launch
1. Open **Game Night** on the TV.
2. The screen says *"Connecting to http://192.168.1.50:8080…"*. **Within 3 seconds, press OK** on the remote. (If you miss it, it shows the address box after a few seconds anyway.)
3. In the box, type `SERVER:PORT` with the on-screen keyboard and press **Enter**.
4. The Game Night lobby appears with a QR code. The TV remembers the address, so next time it opens straight to the lobby.

---

## Part 3: Playing
1. Open **Game Night** on the TV.
2. Everyone joins the home Wi-Fi, opens their phone's **camera**, and points it at the QR code on the TV. Tapping the link opens the game in the phone's browser. No app is needed, and iPhones and Android phones both work.
3. **Game master:** whoever runs the night ticks **"I'm the game master"** when joining. From then on only they (and the TV remote) can pick, restart or end games; everyone else just plays. The game master can hand the role to someone else (**Make GM**) or remove a player (**×**) from the phone lobby. If nobody ticks it, anyone can pick, and the lobby shows a **Become the game master** button.
4. Pick a game on the TV with the remote (arrows + OK; the Magic Remote pointer works too), or from any phone.
5. **Remote:** **Back** pauses a game or closes a menu. **Home** leaves the app; the game keeps going on the server.

## Other TVs in the house
- **Samsung QN65Q60T (2020):** no app needed. Open its **Internet** browser, go to `http://SERVER:PORT/tv.html`, and bookmark it. It should work the same way as the LG, but it hasn't been tried yet.
- **Samsung UN55JU6500 (2015):** its browser is too old for Game Night. Plug in a laptop or a streaming stick and open the same address.

## Troubleshooting
| Problem | Fix |
|---|---|
| Step 1.7 doesn't load | In Portainer, open **Containers → gamenight → Logs**. Check the port and that the container is running. |
| Phones can't open the QR link | `PUBLIC_URL` is wrong. In Portainer: **Stacks → gamenight → Editor**, fix it, click **Update the stack**. |
| TV app says it can't reach the server | Check the address you typed. To change it later, open the app and press **OK** within 3 seconds. |
| Dev Manager can't connect to the TV | Check SSH Server is on in Homebrew Channel, the TV IP is right, the type is **Rooted**, and the password is `alpine`. |
| TV screen stays blank | Close the app (Home) and open it again. If it's still blank, tell Claude. |
