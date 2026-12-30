# SQL to run by hand

Open the project in Supabase, go to **SQL Editor**, start a new query, paste the whole file and select **Run**.

| File | When | Result to expect |
| --- | --- | --- |
| [2026-12-30-run-in-supabase.sql](2026-12-30-run-in-supabase.sql) | Once, after all the older migrations | `browser_write_rules_left` is 0 |

If a message starts with "Skipped", the file is telling you about existing rows to tidy up first. Everything else was still applied, and you can run the file again afterwards.

The full list of migrations, oldest first, is in [supabase/README.md](../../supabase/README.md).
