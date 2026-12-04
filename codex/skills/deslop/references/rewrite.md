## Rewrite mode

`mode=rewrite` is for text the user knows is AI-written and wants to read as if a person wrote it. Use it only when asked. It changes three things and nothing else:

- **Rewrite whole, not minimum change.** Apply C-07 to every stiff or formulaic sentence, whatever the score. Rewrite each paragraph the way a person would say it to the reader: shorter sentences where they help, everyday words, the point first. You may merge, split or reorder sentences inside a paragraph. Keep the order of sections and paragraphs.
- **"Already clean" does not apply.** Still leave a sentence alone if it already reads like a person.
- **Cut harder.** Drop sentences that carry no claim (C-02, C-04) instead of keeping them in plainer words.
- **Undo the template.** Where the draft is a template a person wouldn't write (every bullet a `Label: value`, a Summary section the next section repeats, a heading over every two lines), write it as short paragraphs. Keep a list only where the reader scans items.
- **Vary the sentences.** Mix short sentences with longer ones, and don't start neighbors the same way. Don't add words to get there; merge or split what's already said.
- **Loop the reader check to a pass.** Step 6 is required, with a fresh reader when you can start one, up to three rounds.

Everything else still holds: keep every fact, invent nothing, mark gaps with `[NEEDS SPECIFIC: ...]`, protect code, names and quotes, and run the linter and `facts.py` in step 5. It combines with `mode=embedded` (`mode=rewrite mode=embedded` returns only the embedded blocks).
