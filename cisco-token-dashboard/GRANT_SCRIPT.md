# Grant's read-aloud script: AI token usage dashboard for Cisco

One voice, plain language, about 4 and a half minutes. Written to be read exactly as printed. No technical background needed.

Video to record over: `capture/out/cisco/walkthrough.mp4` (silent, 4:33). Each block below matches one screen, so you can record one block at a time and line them up afterwards.

## Before you record

- Read it out loud once, slowly. Aim for a relaxed, conversational pace, not a presentation voice.
- Pause for a full second between blocks. The picture moves between screens, and the pause hides the seam.
- If a line feels awkward in your mouth, change it. Short and natural beats exact.
- Two lines say "we're assuming" (screen 2). That is intentional: we have not confirmed those facts with Pawan, so we say them as assumptions.

## How to say the unusual words

| Word | Say it like |
|------|-------------|
| Supabase | SOO-pah-bayss |
| Postgres | POST-gres |
| Cursor | as spelled |
| Claude Code | as spelled |
| tokens | as spelled (the unit AI usage is billed in) |

## Script

Times are when each screen appears in the video (minutes:seconds). Word counts are sized so each block fits inside its screen with room to breathe.

### 1. The full system (starts 0:01, about 25 seconds)

Pawan, you told us you'd like an AI dashboard for token usage. Here's what that looks like as a picture. Read it left to right: the people using AI, the tools they use, one Supabase project in the middle, and the systems it connects to. Everything inside the green box is Supabase. Everything outside stays just as it is today.

### 2. Users (starts 0:26, about 15 seconds)

Two groups of people matter here. Engineers and apps use the AI models, and that creates the usage. Team leads and finance read the results. Nobody has to change how they work.

### 3. Clients and identity (starts 0:41, about 25 seconds)

We're assuming your AI calls already pass through a central gateway, and that people sign in with your existing company login. Please tell us if that's wrong. The gateway only has to send one small note per call, and the dashboard is a simple web app on the hosting you already use.

### 4. Step one: capture usage (starts 1:06, about 30 seconds)

Step one: record every AI call. For each one, the gateway sends a note saying which team made it, which model, and how many tokens it used. Tokens are what you're billed for. Supabase checks the note and saves it in a database table. You'd ask an AI coding tool, like Cursor or Claude Code, to build this, and the request you'd paste is right here on screen.

### 5. Step two: fill the gaps (starts 1:36, about 25 seconds)

Step two: fill in the gaps. Not every call goes through the gateway. So each night, a scheduled job collects the usage reports from the AI providers themselves and adds anything that's missing. That way the dashboard total matches the invoice, which is the number finance really cares about.

### 6. Step three: keep it fast (starts 2:01, about 25 seconds)

Step three: keep it fast. The charts don't read every single call. Instead, the database keeps a daily summary of spend by team, provider and model, and refreshes it on a schedule. That keeps the dashboard quick, even with millions of calls behind it.

### 7. Step four: who sees what (starts 2:26, about 30 seconds)

Step four: who sees what. People sign in with your company login, and their team comes along with them. One rule in the database says: you only see your own team's numbers. Finance gets a special role that sees everything. Because the rule lives in the database, the dashboard itself needs no permission code, so there's less to get wrong. And we've built and tested this design.

### 8. Step five: the dashboard (starts 2:56, about 30 seconds)

Step five: the dashboard. A web page reads the data through an interface Supabase creates automatically. Totals update live, without refreshing the page. A small function can also watch each team's budget and send a Slack or email alert when one is getting close. And if your analysts prefer their own reporting tools, they can connect directly.

### 9. Connected systems (starts 3:26, about 20 seconds)

On the far side are the systems it connects to: the AI providers, Slack or email for alerts, and your reporting tools. Nothing here has to be migrated. Supabase sits alongside what you already run.

### 10. Where Supabase sits (starts 3:46, about 25 seconds)

Now count the pieces. Six of the eighteen parts on this map all live in one Supabase project, on one database, with the same security rules everywhere. Building those six separately would mean a database, an intake service, a scheduler, a login service and an API, each with its own settings to keep in sync.

### 11. Start (starts 4:11, about 20 seconds)

To get started, create a Supabase project, connect it to Cursor or Claude Code, and paste this prompt. It builds a first working version: the table, the intake, the daily summary, and a dashboard with sample data. Pawan, we'd be glad to walk through it with your team.

## If a take runs long

Cut in this order, because each one can go without breaking the story:

1. Screen 7, the last sentence ("And we've built and tested this design.")
2. Screen 8, the last sentence about analysts and reporting tools.
3. Screen 10, the second sentence about what the six pieces would be.

## Putting the voice on the video

Save the recording as `voiceover.wav`, then from `capture/out/cisco/` run:

```
../../node_modules/ffmpeg-static/ffmpeg -i walkthrough.mp4 -i voiceover.wav -c:v copy -c:a aac -shortest final.mp4
```

If the voice and picture drift, record one block per file and tell David which screens to line up.
