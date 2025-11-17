# Step-by-Step Setup Guide

## 🖥️ Your Computers:
- **2nd Computer** = Your Mac with iMessage (slow, macOS Catalina, wiped clean)
- **Main Computer** = Your computer with the web interface code

---

## PART 1: Setup on 2nd Computer (Mac with iMessage)

### Step 1: Get the Code on Your 2nd Computer

**On your 2nd computer**, you need to get the `imessage-bridge` folder. Choose ONE of these:

**Option A - Copy via USB/Network:**
1. On your **main computer**, zip the `imessage-bridge` folder
2. Copy it to a USB drive or share it over network
3. On your **2nd computer**, unzip it somewhere (like Desktop or Documents)

**Option B - Clone from Git (if you have a repo):**
1. On your **2nd computer**, open Terminal
2. Navigate where you want the code: `cd ~/Desktop`
3. Clone: `git clone YOUR_REPO_URL`
4. Navigate into it: `cd kalshi/imessage-bridge`

---

### Step 2: Install Python on 2nd Computer

**On your 2nd computer:**

1. Open Terminal (Applications → Utilities → Terminal)

2. Check if Python 3 is installed:
   ```bash
   python3 --version
   ```
   
   If it says "command not found", install Python:
   - Go to https://www.python.org/downloads/
   - Download Python 3.9 or newer for macOS
   - Install it (double-click the .pkg file)

3. Verify it works:
   ```bash
   python3 --version
   ```
   Should show something like "Python 3.9.x"

---

### Step 3: Install ngrok on 2nd Computer

**On your 2nd computer:**

1. Open Terminal

2. Install ngrok:
   ```bash
   brew install ngrok
   ```
   
   If you don't have Homebrew, install it first:
   ```bash
   /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
   ```
   
   Then install ngrok:
   ```bash
   brew install ngrok
   ```

   **OR** download manually:
   - Go to https://ngrok.com/download
   - Download for macOS
   - Unzip it
   - Move `ngrok` to `/usr/local/bin/` or add it to your PATH

3. Test ngrok works:
   ```bash
   ngrok version
   ```

---

### Step 4: Setup Python Environment on 2nd Computer

**On your 2nd computer:**

1. Open Terminal

2. Navigate to the imessage-bridge folder:
   ```bash
   cd ~/Desktop/imessage-bridge
   ```
   (Or wherever you put it)

3. Make the start script executable:
   ```bash
   chmod +x start_server.sh
   ```

4. Run the start script (this will install everything needed):
   ```bash
   ./start_server.sh
   ```

   **Wait for it to finish!** It might take a few minutes on a slow computer.
   
   You should see:
   ```
   Starting HTTP Bridge Server on http://0.0.0.0:8765
   ```

5. **Keep this terminal window open!** Don't close it.

---

### Step 5: Start ngrok Tunnel on 2nd Computer

**On your 2nd computer:**

1. Open a **NEW Terminal window** (don't close the first one!)

2. Start ngrok:
   ```bash
   ngrok http 8765
   ```

3. You'll see a screen with URLs. Look for the **HTTPS** one:
   ```
   Forwarding  https://abc123.ngrok-free.app -> http://localhost:8765
   ```

4. **Copy the HTTPS URL** (the part that says `https://abc123.ngrok-free.app` or similar)
   - Write it down or keep it handy
   - You'll need it in a minute!

5. **Keep this terminal window open too!**

---

## PART 2: Setup on Main Computer (Web Interface)

### Step 6: Create Environment File on Main Computer

**On your main computer:**

1. Open the project folder (`/Users/maxta/Downloads/kalshi/`)

2. Create a file called `.env.local` in the root folder (same level as `package.json`)

3. Open `.env.local` in a text editor and paste this:
   ```
   NEXT_PUBLIC_IMESSAGE_WS_URL=wss://YOUR-NGROK-URL-HERE/ws
   IMESSAGE_BRIDGE_URL=https://YOUR-NGROK-URL-HERE
   ```

4. **Replace `YOUR-NGROK-URL-HERE`** with the actual ngrok URL you copied from Step 5
   
   For example, if your ngrok URL was `https://abc123.ngrok-free.app`, your file should look like:
   ```
   NEXT_PUBLIC_IMESSAGE_WS_URL=wss://abc123.ngrok-free.app/ws
   IMESSAGE_BRIDGE_URL=https://abc123.ngrok-free.app
   ```

5. Save the file

---

### Step 7: Start Web Interface on Main Computer

**On your main computer:**

1. Make sure you're in the project folder:
   ```bash
   cd /Users/maxta/Downloads/kalshi
   ```

2. Start the development server:
   ```bash
   pnpm dev
   ```

3. Open your browser and go to: `http://localhost:3000/messages`

4. Open the browser's Developer Console (F12 or Cmd+Option+I)
   - Look for "WebSocket connected" message
   - If you see that, it's working! 🎉

---

## ✅ How to Know It's Working:

**On your 2nd computer:**
- Terminal 1 shows: "Starting HTTP Bridge Server..."
- Terminal 2 shows: ngrok forwarding screen

**On your main computer:**
- Browser console shows: "WebSocket connected"
- You can see the messages page

---

## 🛑 To Stop Everything:

**On 2nd computer:**
- Press `Ctrl+C` in both terminal windows
- Close the terminals

**On main computer:**
- Press `Ctrl+C` in the terminal running `pnpm dev`

---

## ❌ Troubleshooting:

**"WebSocket connection failed"**
- Check that ngrok is still running on 2nd computer
- Make sure you used `wss://` (with 's') not `ws://` in .env.local
- Check the ngrok URL is correct

**"Failed to connect to bridge server"**
- Make sure the bridge server is running on 2nd computer (Step 4)
- Check ngrok is running on 2nd computer (Step 5)
- Try accessing `https://your-ngrok-url/health` in a browser

**"Python not found"**
- Install Python 3 from python.org
- Make sure it's Python 3, not Python 2

**"ngrok command not found"**
- Install Homebrew first, then install ngrok
- Or download ngrok manually and add it to your PATH

---

## 📝 Quick Checklist:

**2nd Computer:**
- [ ] Code copied/cloned to 2nd computer
- [ ] Python 3 installed
- [ ] ngrok installed
- [ ] Bridge server running (`./start_server.sh`)
- [ ] ngrok tunnel running (`ngrok http 8765`)
- [ ] ngrok HTTPS URL copied

**Main Computer:**
- [ ] `.env.local` file created
- [ ] ngrok URLs added to `.env.local`
- [ ] Next.js server running (`pnpm dev`)
- [ ] Browser shows "WebSocket connected" in console

---

That's it! If you get stuck on any step, check the troubleshooting section or look at the error messages - they usually tell you what's wrong.

