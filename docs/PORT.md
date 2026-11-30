# Port provenance

This repository began as a copy of the existing Hauntplan prototype at
[`comingtoyourhouse` commit `127649c`](https://github.com/thomasnguyen/comingtoyourhouse/tree/127649c0de4b0bdad1fd486fe03dfedf8f3b1cda).
The original app code was developed there from 7 to 9 November 2026, inside the hackathon's submission period,
before this repository existed.

On 2026-11-09, Kiro CLI V2 ran a `git archive | tar` copy of that commit into
this local repository, corrected a failed `tar` invocation, and ran `npm run
build` successfully. The copied snapshot contains 496 tracked paths; a
byte-for-byte comparison found no missing or changed source paths. The Kiro
session is `a5c5cd44-5292-436c-a386-5ba441f7d35e` (0.40 credits). Its full
export is committed at `.kiro/logs/port-copy.json`.

Kiro operated and verified this copy. The copied implementation is not code
authored by Kiro. New features or changes that Kiro writes here will be
recorded separately with their own commits and evidence.

Kiro CLI later created and pushed the GitHub repository privately. After owner
approval, it was made public and deployed at
[partysim.app](https://partysim.app) with its own
Convex project. Kiro drafted the deployment plan; Codex corrected it and
performed the public deployment. See [DEPLOY.md](DEPLOY.md) for service state.
