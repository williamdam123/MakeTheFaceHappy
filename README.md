# MakeTheFaceHappy

A browser-based 3D arcade shooter. Play as a customizable character, defend a sunny neighborhood from zombies, and fill the Happy-O-Meter before time runs out.

## Play the Game

### What you need

- A current version of Microsoft Edge, Google Chrome, or Firefox.
- Python 3 installed on Windows. The game uses Python’s built-in web server; you don’t need to install packages or use VS Code.
- An internet connection to load the Three.js graphics library.

### 1. Find the game folder

Open the `MakeTheFaceHappy` folder in File Explorer. It should contain `index.html`, `styles.css`, and these five JavaScript files:

- `audio.js`
- `entities.js`
- `game.js`
- `storage.js`
- `world.js`

Keep these files together in the same folder.

### 2. Start the local web server

In File Explorer, open the `MakeTheFaceHappy` folder. Click the address bar, type `powershell`, and press **Enter**. In the PowerShell window that opens, run:

```powershell
py -m http.server 8000
```

If Windows says it cannot find `py`, try:

```powershell
python -m http.server 8000
```

Leave the PowerShell window open while you play.

### 3. Open the game

Open your browser and go to:

**http://localhost:8000**

To stop the server when you’re finished, return to PowerShell and press **Ctrl+C**.

> Don’t open `index.html` by double-clicking it. The game uses browser modules that need to be served from a local web address.

## How to Play

- **Move:** W, A, S, D
- **Aim:** Move the mouse over the game
- **Shoot:** Left-click or press **Space**
- **Turn the camera:** Hold the right mouse button and drag
- **Switch views:** Scroll the mouse wheel to change between first-person and third-person
- **Pause or resume:** Press **P** or **Esc**
- **Return to the menu:** Press **M** while paused
- **Restart the round:** Press **R** while paused or after a round ends

Only happy-faced zombies fill the Happy-O-Meter. Each happy zombie takedown adds **5%**; other emotions add no progress. Happy zombies make up **60% of spawns**. Fill the meter before the two-minute timer runs out to advance to a more challenging round. Watch your health—zombies attack, and their toughness increases in later rounds.

## Saves and Settings

Choose **Save slots** from the main menu, or pause during a game to save your run. You can save, load, or delete saves in any of the **15 slots**. Deleting a save asks for confirmation.

Saves are stored in your browser on this device. They aren’t shared between browsers or computers, and clearing browser data or using a private window may remove them.

Use the vertical sliders during gameplay to adjust music and sound effects. Both start at 50%.

## Troubleshooting

- **The browser can’t connect:** Make sure the PowerShell window is still open, then try `http://localhost:8000` again.
- **The address is already in use:** Start the server on another port with `py -m http.server 8001`, then visit `http://localhost:8001`.
- **Windows can’t find `py` or `python`:** Install Python 3 for Windows, then close and reopen PowerShell and try again.
- **The page opens but the 3D game doesn’t appear:** Check that you started the server from the folder containing `index.html`, reload the page, and confirm your internet connection allows access to jsDelivr.
