# board.json

The engine draws one page at a time (1920×1080, 30 fps). Each page lasts from its `start` to the next page's `start` (the last page to the end of the voice). Between pages a duster wipes the board (last 0.5 s of the page). All times are seconds on the voice clock.

```json
{ "audio": "voice/input.mp3",
  "fps": 30,
  "style": { "theme": "white", "exam": "BPSC 69th Prelims", "subject": "अर्थव्यवस्था", "channel": "",
             "progress": true, "dim_wrong": true, "pen": true, "cps": 16 },
  "thumbnail": { "lines": [ { "text": "BPSC ==अर्थव्यवस्था==", "size": "xl" },
                            { "text": "15 सबसे ज़रूरी प्रश्न", "size": "lg" },
                            { "text": "69th Prelims (Solved)", "size": "md" } ],
                 "sticker": "Must Watch" },
  "pages": [
    { "type": "title", "start": 0, "lines": [
        { "text": "15 ज़रूरी प्रश्न", "at": 0.8, "end": 3.0, "size": "xl" },
        { "text": "BPSC 69th Prelims — अर्थव्यवस्था (Solved)", "at": 3.4, "end": 6.5, "size": "md" } ] },
    { "type": "question", "start": 12.0, "number": 1, "total": 15,
      "question": { "text": "भारत में ==राष्ट्रीय आय== की गणना कौन-सी संस्था करती है?", "at": 13.0, "end": 17.5 },
      "options": [ { "label": "A", "text": "भारतीय रिज़र्व बैंक", "at": 18.5, "end": 20.0 },
                   { "label": "B", "text": "राष्ट्रीय सांख्यिकी कार्यालय (NSO)", "at": 20.5, "end": 23.0 },
                   { "label": "C", "text": "नीति आयोग", "at": 23.5, "end": 24.8 },
                   { "label": "D", "text": "वित्त मंत्रालय", "at": 25.2, "end": 26.5 } ],
      "think": { "at": 27.5, "secs": 5 },
      "answer": { "label": "B", "at": 33.0,
                  "check": { "status": "match", "official": "B", "source": "BPSC final answer key, 69th CCE (URL)" } },
      "notes": [ { "text": "NSO, **MoSPI** के अंतर्गत काम करता है", "at": 36.0, "end": 42.0 },
                 { "kind": "formula", "text": "राजकोषीय घाटा = कुल व्यय − कुल प्राप्तियाँ (उधार छोड़कर)", "at": 44.0, "end": 49.0 } ] },
    { "type": "notes", "start": 58.0, "number": 1, "notes": [
        { "kind": "table", "rows": [ ["घाटा", "सूत्र"], ["राजस्व घाटा", "राजस्व व्यय − राजस्व प्राप्तियाँ"] ], "at": 58.4, "end": 64.0 },
        { "kind": "timeline", "points": [ { "label": "1991", "text": "उदारीकरण" }, { "label": "2017", "text": "GST लागू" } ], "at": 64.5, "end": 69.0 },
        { "kind": "flow", "steps": ["बचत", "निवेश", "उत्पादन", "रोज़गार"], "at": 69.5, "end": 73.0 } ] },
    { "type": "outro", "start": 1720.0, "lines": [ { "text": "धन्यवाद!", "at": 1720.5, "size": "xl" } ] }
  ] }
```

## Page types
- `title` — the intro. 1–4 `lines` (sizes `xl`, `lg`, `md`, `sm`), centred, the first underlined. Use what the speaker says (exam, topic, how many questions). A long intro with real content (> ~40 s) gets a following `notes` page.
- `question` — header "प्रश्न N / total" + exam/subject tag, progress dots at the bottom, the question, options (2×2 when short, else one per row), think timer, answer circle and tick, optional notes. `total` = the number of questions in the recording.
- `notes` — explanation that does not fit under the question, or a long explanation. Header "प्रश्न N — व्याख्या" (or `"heading"`).
- `outro` — closing words (thanks, next video, channel name if the speaker says it).

## Notes and diagrams (in `notes` of a question or notes page)
- text (default): `{ "text": "...", "at", "end" }` — a bullet point, 4–14 words, the speaker's own point.
- `formula`: a definition or formula the speaker states, drawn in a red box.
- `table`: `rows` (first row = headings), 2–4 columns, up to ~5 rows — for comparisons ("X vs Y", types of …).
- `timeline`: 2–6 `points` with `label` (a year/date) and short `text` — when the speaker goes through dates.
- `flow`: 2–5 short `steps` — a process or cause → effect chain.
Diagram parts are drawn one after another between its `at` and `end`. Use a diagram whenever the speech has that shape; never invent content for it. A question page fits about 2–3 short notes or one diagram under the options; more → a `notes` page.

## Marks inside any text
- `==word==` or `==several words==`: yellow highlighter swiped after the words are written. 1–3 key terms per question, the words the speaker stresses or the exact concept being tested. Not on whole sentences.
- `**word**`: written in red ink — for a trap word in the question ("**नहीं**", "**असत्य**", "**सही नहीं**") or a key number.

## Text rules
- Question and options: the speaker's wording, cleaned up — fix the transcription's spelling, matras and nukta; numbers and years as digits; English terms in Latin (GDP, RBI, NSO, GST); remove filler ("तो", "अच्छा", "देखिए", repeats) but never meaning; never shorten the question.
- Option labels as spoken: A/B/C/D, or 1/2/3/4, or क/ख/ग/घ.
- The board language is the language the speaker reads the question in (Hindi → Devanagari, English terms in Latin). For an English board set `"q_word": "Question"`, `"explain_word": "Explanation"`, `"think_word": "Think…"`, `"answer_word": "Answer"`.
- No asides (like/subscribe, "bahut important hai") as notes, except in the outro.

## Timing rules
- Question page `start`: about 0.3 s before the speaker starts that question, after the previous explanation ends. The first page starts at 0.
- `at` / `end` of every item = when the speaker starts / finishes saying it (words.json). `cps` caps the writing speed.
- `think`: only when the speaker actually leaves time to think — a pause of 2.5 s or more after the options, or words like "सोचिए", "pause कीजिए", "कमेंट में बताइए". `at` = the start of that pause (end of the last option or of the "sochiye" words), `secs` = the pause length rounded down (3–10). It stops by itself when the answer comes. Never add a timer where the speaker goes straight to the answer.
- `answer.at` = the moment the speaker says the answer ("सही उत्तर है B"). The circle (0.7 s) and tick follow; wrong options fade.
- If the speaker never states the answer, leave `answer` out and say so at delivery.

Finding times — never guess them:
```
python3 SKILL/scripts/locate.py SHORT "सही उत्तर"                # best matches: start, end, context
python3 SKILL/scripts/locate.py SHORT "विकल्प सी" --after 300    # only after 300 s
python3 SKILL/scripts/locate.py SHORT --around 312.5            # words around a time
```
`transcript.md` lines show `[mm:ss = seconds] (w12-w40) text`; `words.json` has every word's start and end. A pause shows up as a gap between one word's `end` and the next word's `start`.

## Thumbnail (`thumbnail`)
2–3 lines, big and short: line 1 the exam + subject (one word highlighted), line 2 the hook ("15 सबसे ज़रूरी प्रश्न", "ये गलती मत करना"), line 3 optional detail. `sticker`: 1–3 words in a red tag ("Must Watch", "PYQ", "Solved"). Uses the video's theme.

## Style
`theme`: `white` (default), `green` (chalkboard), `black` (blackboard), `notebook` (ruled copy page). `exam` + `subject` = the tag at the top right (empty to hide). `channel` appears in the PDF. `progress` (dots), `dim_wrong`, `pen`, `cps`, `answer_color` (only to override the theme).

## Working through a long recording
Question by question: read that stretch of the transcript, write the page, look up its times, then move on. Keep one board.json. Keep numbering consistent with what the speaker says.
