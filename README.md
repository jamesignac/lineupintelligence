# LineupIntelligence

Explore NBA lineups, compare how a team plays with or without specific players, and review shot charts for individual games or entire seasons.

The app runs in your browser on your own computer. No account or API key is required. **Keep the terminal window open while you use the app.** The first launch downloads current-season games from the NBA and can take several minutes.

## Before you start

1. If you received a ZIP, extract it first. Open the folder that contains `README.md`, `setup.cmd`, and the `frontend` folder.
2. Install [Python 3.12](https://www.python.org/downloads/). On Windows, select **Add python.exe to PATH** if the installer offers it.
3. Install [Node.js 24](https://nodejs.org/en/download), which includes npm. If you already have Node.js 22, version 22.12 or later in that series also works.
4. Stay connected to the internet and follow the steps for [Windows](#windows) or [Mac](#mac). Run one command at a time. If a command fails, see [Troubleshooting](#troubleshooting) before continuing.

## Windows

In File Explorer, open the app folder. Click the address bar, type `powershell`, and press **Enter**.

### Set up once on Windows

Run the setup script and wait for the **Ready** message.

```powershell
.\setup.cmd
```

### Start the app on Windows

Run this command after setup and each time you reopen the app.

```powershell
.\start.cmd
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000) in your browser. To stop the app, press **Ctrl+C** in PowerShell.

## Mac

Open **Terminal**. Type `cd` followed by a space, drag the app folder from Finder into Terminal, then press **Return**. Repeat this whenever you open a new Terminal window.

### Set up once on Mac

These commands create a Python environment, install the dependencies, and build the app.

```bash
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.lock.txt
npm ci --prefix frontend
npm run build --prefix frontend
```

### Start the app on Mac

Run this command after setup and each time you reopen the app.

```bash
.venv/bin/python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000) in your browser. To stop the app, press **Control+C** in Terminal.

## Try your first analysis

1. Open **Experimenter**. Choose a season, **Regular Season** or **Playoffs**, and a team. Start with **Full game**.
2. Select two teammates. Remove any extra selections with the **×** on each player card. Set both players to **With** and check the minutes, possessions, and net rating for their time together.
3. Switch the second player to **Without**. The results now cover minutes when the first player was on the floor and the second was off, including games the second player missed.
4. For a side-by-side comparison, open **Compare lineups**. Choose the same team and players for **Lineup A** and **Lineup B**. Set the second player to **With** in A and **Without** in B.

You can select one to five players. Set all five to **With** to isolate an exact lineup. Click a selected player’s name to see their averages and shot chart.

| To do this | Open |
| --- | --- |
| Explore lineup ratings, shooting splits, and shot locations | **Experimenter** |
| Search and sort lineups across teams, filter by minutes or possessions, or export the visible page as a CSV | **Lineup viewer** |
| Compare two groups of players from the same or different teams | **Compare lineups** |
| Review scores and analyze one game or a group of games | **Team games** |

Use **Game period** to focus on a quarter or overtime. Under **Date range**, choose dates and click **Apply dates**.

**Share analysis** copies a link with your selections. A `127.0.0.1` link opens on the recipient’s own computer. They need the app running on the same port and the relevant games imported. To share results with someone who doesn’t have the app, use **Export page** in **Lineup viewer**.

## Game data and updates

The app saves validated games in `data/lineups.db`. A fresh installation downloads its own data, so coverage can differ between computers. Open **Data & methodology** at the bottom of the app to check imported games, shot coverage, and metric definitions.

- On startup, the app checks the current regular season and playoffs for completed games and recent corrections. If you have saved games, choose **Open saved data** to browse during the update.
- At **7 a.m. Eastern** each day, if the app is running, it also checks the previous five seasons. Downloading that history can use several gigabytes of disk space.
- If an update fails, previously validated games stay available. Games that fail validation are left out of the results.

### Import games manually

Stop the app with **Ctrl+C** and run the command for your computer from the app folder. When it finishes, start the app again and reload the browser.

| What to import | Windows PowerShell | Mac Terminal |
| --- | --- | --- |
| Current regular season, including recent corrections | `.\.venv\Scripts\python.exe -m backend.pipeline --recent` | `.venv/bin/python -m backend.pipeline --recent` |
| Current and previous five seasons, including playoffs | `.\.venv\Scripts\python.exe -m backend.pipeline --history` | `.venv/bin/python -m backend.pipeline --history` |

## Troubleshooting

- **Python or npm is missing.** Reopen PowerShell or Terminal after installing Python and Node.js. Check `python --version` on Windows or `python3.12 --version` on Mac, then `node --version`. Run the first-time setup again from the app folder.
- **The browser can’t connect.** Check that the start command is still running and that the terminal shows `http://127.0.0.1:8000`. If the port is already in use, check whether the app is already open.
- **The app has no games.** Check your connection and let the first update finish. If the workspace is still empty, try the manual current-season import above.
- **A lineup has no results.** Check **Data & methodology** for season coverage. Clear any game selection, reset the dates, and try **Full game**. A combination only appears if the players matched your selections during an imported game.
