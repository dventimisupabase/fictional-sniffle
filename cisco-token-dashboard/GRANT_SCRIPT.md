# Grant's read-aloud script: AI token usage dashboard for Cisco

One voice, plain language, tight. Read it as printed. No technical background needed.

Each block opens with a **look-here line** that tells the viewer where to look on the page, then says what it means. Keep the look-here line first; it is what keeps the viewer oriented while the picture moves.

Video to record over: `capture/out/cisco/walkthrough.mp4` (silent, 3:36). One block per screen. Every block is shorter than its screen, so there is room to breathe.

## Before you record

- Read it aloud once, slowly. Relaxed and conversational, not a presentation voice.
- Pause one full second between blocks. The picture moves between screens and the pause hides the seam.
- Screen 3 says "we're assuming" on purpose. We have not confirmed those two facts with Pawan.

## Words to say carefully

| Word     | Say it like   |
|----------|---------------|
| Supabase | SOO-pah-bayss |
| Postgres | POST-gres     |

## Script

Times are when each screen appears in the video.

### 1. The full system (0:01, about 20 seconds)

This is the whole system on one page. Read it left to right: people, their tools, one Supabase project in the middle, and your other systems on the right. Everything inside the green box is Supabase. Everything outside stays as it is today.

### 2. Users (0:23, about 10 seconds)

Look at the far left. Engineers and apps use AI models. Team leads and finance read the results.

### 3. Clients and identity (0:35, about 15 seconds)

Now the next column. We're assuming your AI calls pass through a central gateway, and people sign in with your company login. Tell us if that's wrong.

### 4. Step one: capture usage (0:52, about 20 seconds)

Step one. Look at the highlighted boxes in the green area. Every AI call sends a short note: which team, which model, how many tokens. Supabase checks it and saves it in a table. The code box shows that table, and the prompt shows what you'd ask Cursor or Claude Code to build.

### 5. Step two: fill the gaps (1:14, about 18 seconds)

Step two. Look at the box labeled Cron inside the green area, and the model providers on the far right. Each night, a job pulls the providers' own usage reports and fills any gaps. So the dashboard matches the invoice.

### 6. Step three: keep it fast (1:34, about 18 seconds)

Step three. Look at the box labeled Rollup views inside the green area. Instead of reading every call, the database keeps a daily total per team, provider and model. That keeps the charts quick.

### 7. Step four: who sees what (1:54, about 22 seconds)

Step four. Look at the Identity provider box, just left of the green area, and the database inside it. Each person's team travels with their login, and one rule in the database says: you only see your own team. Finance gets a role that sees everything. The dashboard itself needs no permission code.

### 8. Step five: the dashboard (2:18, about 22 seconds)

Step five. Look at the Dashboard app box, just left of the green area. It reads the data through an interface Supabase creates for you, and totals update live. A small function can send a Slack or email alert when a team nears its budget.

### 9. Connected systems (2:42, about 12 seconds)

Now look at the far right column: the AI providers, Slack or email, and your reporting tools. Nothing gets migrated. Supabase sits beside what you already run.

### 10. Where Supabase sits (2:56, about 18 seconds)

Now look at everything highlighted in green. Six of the eighteen parts on this map live in one Supabase project, with one set of security rules. Built separately, each would need its own settings to keep in sync.

### 11. Start (3:17, about 15 seconds)

Last, look at the prompt box. Create a Supabase project, connect it to Cursor or Claude Code, and paste this prompt. It builds a first working version with sample data. Pawan, we'd be glad to walk through it with your team.

## If a take runs long

Cut the last sentence of screen 7 or screen 8 first.

## Putting the voice on the video

Save the recording as `voiceover.wav`, then from `capture/out/cisco/` run:

```
../../node_modules/ffmpeg-static/ffmpeg -i walkthrough.mp4 -i voiceover.wav -c:v copy -c:a aac -shortest final.mp4
```

If voice and picture drift, record one block per file and tell David which screens to line up.
