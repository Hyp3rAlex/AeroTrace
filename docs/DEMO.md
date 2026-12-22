# Demo: storyboard and recording

A 90-second walk through the application as it runs, with synthetic data. `scripts/record_demo.mjs` drives a real
Chromium browser through the scenes below and records it; nothing is edited afterwards. The script adds a caption
strip at the bottom of the window, and its first caption says so. Everything else is the application.

## Storyboard
| Time | Screen | What it shows |
|---|---|---|
| 0 to 10 s | `/studio` | The product tour and its assembly sweep; the model is generated in code |
| 10 to 25 s | `/assets/AT-0042?component=CMP-0002` | The fan rotor's failed inspection, 1.94 mm against 1.20 to 1.80 mm, then the exploded view with the selection kept |
| 25 to 40 s | `/findings/QA-0001`, `/reviews/REV-0001` | The finding's trace, and a review comparing the evidence before and after |
| 40 to 55 s | `/traceability`, `/planning` | The requirement matrix and graph; what is due next and the risk matrix |
| 55 to 75 s | `/verification/VRN-1001`, `/verification/VRN-1002` | The controlled regression: the failed run, then the run that restored the rule |
| 75 to 90 s | `/studio#architecture` | The stack and its layers, then what has not been verified |

The verification scenes show runs that are imported from GitHub Actions; they are historical, not live.

## Recording
1. Start a separate Compose project with its own ports, passwords and volume, for example
   `COMPOSE_PROJECT_NAME=aerotrace-demo-rec AEROTRACE_DB_PORT=5733 AEROTRACE_WEB_PORT=8388 AEROTRACE_DB_PASSWORD=<choose>
   AEROTRACE_DEMO_PASSWORD=<choose> docker compose up -d --build --wait`, and remove it afterwards with the same
   variables and `docker compose down -v`. Never record against a stack whose records matter.
2. Import the evidence artifacts of the two runs (`scripts/import_evidence.py <file> --url <base url>`), the failed
   run 50836859330 first and then run 50837362132, so that they become VRN-1001 and VRN-1002.
3. `node scripts/record_demo.mjs <base url> <demo password> <output.webm>`. It prints each caption with its time.
4. Keep the video out of the repository; it is several megabytes.

The script signs in as the demo reviewer and only reads. Browser video has no mouse pointer, and the model is drawn
by the software renderer of a headless browser, so motion is smoother on a real graphics card.

## Last recording
Recorded on 22 Dec 2026 from commit `e2b4eeb`, against a separate stack with the synthetic demo data: 81.8 s, WebM
(VP8), 1280 × 720, 11.5 MB. It is kept outside the repository. In the explorer scene the
caption covers the view's slider bar while the model explodes.
