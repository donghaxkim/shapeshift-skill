# Recognition prompt (fresh subagent; neutral file names only)

You are a viewer scrolling a social feed with the sound off. Using the Read tool, view these images one at a time, in this order: [sheet_96.png, sheet_blur.png, hero_160.png, sheet_160.png]. Each comes from one short muted animated logo, shown small (sheets are 2×2 frames). Do not open other files, search the web, or use file or folder names as hints.

After EACH image, before viewing the next, write:
(1) in one or two words, the holiday, event or occasion it is themed for, or 'none';
(2) confidence 0–100;
(3) the single visual element that decided it;
(4) what else it could be confused with.

Last, pick the best match for the whole set from this shuffled list: [target occasion, 2–4 near neighbours (e.g. New Year's Eve, generic winter, Hanukkah, birthday, Valentine's), product launch, none/brand default]. Return only these answers.

(Order the reviewers' image lists differently, and run at least two reviewers. Pass: ≥ 90 % name it at 160 px, ≥ 70 % at 96 px or blurred, ≤ 5 % name a neighbour.)
