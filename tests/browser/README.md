# Browser E2E testing

`e2e-suite.js` is a synchronous, dependency-free test suite that runs
inside the page against the deterministic `window.__TV` control surface
(see `src/main.js`). Because it never waits on timers, it works in
hidden/throttled tabs — important for headless bot runs.

## Run with Hermes browser_exec (the bot)

```python
# 1. Open the game
new_tab("file:///home/nvidia/Desktop/thinkville/index.html")
wait_for_load()

# 2. Wait for boot
js("window.__TV && window.__TV.ready")   # -> True

# 3. Inject + run the suite
src = open("tests/browser/e2e-suite.js").read()
js(src)
print(js("JSON.stringify(window.__TV_E2E())"))
```

## Run manually

Open `index.html` in a browser, paste the contents of `e2e-suite.js`
into the DevTools console, then run `window.__TV_E2E()`.

## What it covers

- page errors, renderer draw calls/triangles
- simulation stepping: clock, movement, needs bounds, world bounds, legal states
- determinism: same seed ⇒ identical town after identical stepping
- villager selection → inspector DOM, greet bubbles
- party economy (cost, failure without gold, no charge on failure)
- real DOM clicks: speed buttons, pause, quest panel open/close
- day/night: stars and sun intensity flip correctly
- 3-day stability run: no errors, finite positions, quest progression, rumor feed

## Screenshot QA

Visual checks (not automatable here): capture day and night frames and
inspect with vision — see the git history for the QA pass that shaped
the current look.