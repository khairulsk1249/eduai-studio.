# Answer check, YouTube SEO pack, PDF notes

## Answer check (before rendering)
For every question with an answer:
1. Search for the official answer key first (for BPSC: the commission's final/revised answer key for that exam, on bpsc.bihar.gov.in or its notice PDFs; for other exams the conducting body's key). Note the question's set/series if keys differ by series — match by question text, not number.
2. If there is no official key, check the fact in two reliable, independent sources (government sites, NCERT/standard textbooks, RBI/ministry pages, reputable news).
3. Record in `answer.check`: `{"status": "match" | "differs" | "not_found" | "deleted", "official": "<label>", "source": "<name + URL>"}`. `deleted` = the commission dropped the question.
4. Never change `answer.label` — the video shows what the speaker said. At delivery list every `differs`, `deleted` and `not_found` plainly: question number, the speaker's answer, the key's answer, the source. The PDF marks `differs` under that question.
Do not tell the user how you searched; give the result.

## YouTube SEO pack
1. `python3 SKILL/scripts/make_seo.py SHORT` → `out/chapters.txt` (exact question times, YouTube-valid) and a `out/youtube.md` skeleton.
2. Complete `out/youtube.md`:
   - **Title options (3)**: 50–70 characters, Hindi with the search terms people type: exam + year/phase + subject + "Questions"/"PYQ"/"Solved" + one hook. Example shape: "BPSC 69th Economy के 15 ज़रूरी प्रश्न | PYQ Solved". No fake claims.
   - **Description**: 2–3 lines on what is covered (exam, subject, number of questions, with explanation), a line saying the PDF notes are available (only if the user shares them somewhere — otherwise leave it out), then the chapters exactly as in chapters.txt, then 3–5 hashtags (#BPSC #BPSC70th #Economy ...).
   - **Tags**: 15–25, Devanagari + Roman (BPSC economy, bpsc arthvyavastha, अर्थव्यवस्था प्रश्न, bpsc pyq, ...), under 450 characters.
   - **Thumbnail text**: the lines used in `board.json` → `thumbnail`.
3. `node SKILL/scripts/render.mjs SHORT --thumbnail` → `out/thumbnail.jpg` (1280×720). Look at it: big, readable at phone size, nothing cut off.

## PDF notes
`node SKILL/scripts/make_pdf.mjs SHORT` → `out/notes.pdf` (A4): a header (title, exam · subject, channel), every question with options, the correct one in green with ✓, the answer line, the explanation (bullets, formula boxes, tables, timelines, flows), answer-key warnings, and a Quick Revision table on the last page. Options: `--title "..."`, `--channel "..."`, `--no-revision`. Skip only if the user said no PDF. Look at the first page after making it.
