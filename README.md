# LineupIntelligence

Explore NBA lineups, compare how a team plays with or without specific players, and review shot charts for individual games or entire seasons.

## Run on Windows or Mac

**1. Install the prerequisites once.** Install [Git](https://git-scm.com/downloads), [Python 3.12](https://www.python.org/downloads/), and [Node.js 24](https://nodejs.org/en/download) with npm. If the Windows Python installer offers **Add python.exe to PATH**, select it.

Already have Node.js 20.11 or newer? You can keep it. When the web app needs a newer version to build, npm downloads Node.js 24 into its cache and uses it for that step. Your system installation stays unchanged.

**2. Clone and start the app.** Open a new **PowerShell** window on Windows or **Terminal** on Mac. Run these three commands, one line at a time.

```sh
git clone https://github.com/jamesignac/lineupintelligence.git
cd lineupintelligence
node start.mjs
```

**3. Open [http://127.0.0.1:8000](http://127.0.0.1:8000)** when the terminal says `Uvicorn running`. Keep the terminal open. Press **Ctrl+C** there to stop the app.

The first run installs the app’s packages, builds the interface, and downloads completed NBA games for the current season. Stay connected to the internet and allow several minutes. You can follow the game import in your browser. The app runs locally without an account or API key.

### Next time

Open PowerShell or Terminal in the `lineupintelligence` folder and run just this command.

```sh
node start.mjs
```

To get the latest version, stop the app and run `git pull` in that folder before starting it again. The launcher updates dependencies and rebuilds the interface when needed. Your saved games stay in the `data` folder.

## Try your first analysis

1. Open **Experimenter**. Choose a season, **Regular Season** or **Playoffs**, and a team. Start with **Full game**.
2. Use the checkboxes on the right of the roster to select two teammates. Click a player’s photo or name to open their profile without changing your lineup. Set both players to **With** and check the minutes, possessions, and net rating for their time together.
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

### Optional imports

Stop the app with **Ctrl+C**. In the same folder, run one of these commands on Windows or Mac. When the import finishes, run `node start.mjs` again.

- `node start.mjs --history` downloads the current and previous five seasons, including playoffs. This can take a while. You can rerun it to resume.
- `node start.mjs --recent` checks the current regular season for missing games and recent corrections.

## Troubleshooting

- **A command is missing.** After installing the prerequisites, reopen PowerShell or Terminal. Check `git --version`, `node --version`, and either `py -3 --version` on Windows or `python3.12 --version` on Mac.
- **The launcher can’t find `start.mjs`.** Make sure you’re in the cloned folder. Run `cd lineupintelligence` from its parent folder, then `node start.mjs`.
- **The browser can’t connect.** Check that the start command is still running and that the terminal shows `http://127.0.0.1:8000`. If the port is already in use, check whether the app is already open.
- **The app has no games.** Check your connection and let the first update finish. If the workspace is still empty, stop the app and run `node start.mjs --recent`, then restart it.
- **A lineup has no results.** Check **Data & methodology** for season coverage. Clear any game selection, reset the dates, and try **Full game**. A combination only appears if the players matched your selections during an imported game.
