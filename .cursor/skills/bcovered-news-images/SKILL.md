---
name: bcovered-news-images
description: Directs fal-generated visual-led thumbnails for BCovered news articles and community mailbox posts. Use when changing the news or community image pipeline, writing thumbnail prompts, or when generated images look repetitive, text-free, or off-brand.
---

# BCovered news and community images

Adapted from the Fintastic Worlds `tino-image`, `fd-photographer`, `falai` and `fal-vision` skills.

## Where it lives

| Piece | File |
| --- | --- |
| Shot slots, looks, briefs, headline, prompt | `supabase/functions/website-news-worker/imageRules.ts` (pure, tested in `src/pages/migration/forms/website.test.ts`) |
| Director, generation, review, storage | `supabase/functions/website-news-worker/images.ts` |
| `image` action and daily hand-off | `supabase/functions/website-news-worker/index.ts` |
| News editor and settings | `src/pages/migration/admin/NewsAdmin.tsx` |
| Community cards | `src/pages/migration/profile/sections/Community.tsx` |
| Community dispatch and feed image | `supabase/migrations/20261230_0162_community_mail_images.sql` |

## Pipeline

1. The daily generator saves the article with a stock photo from `CATEGORY_IMAGES`.
2. `website_news_image_dispatch` or `community_image_dispatch` starts a separate `image` run, so the article or post is safe and the thumbnail has its own time limit.
3. Gemini writes a JSON brief from the title, summary and profile. If that fails, the category recipe in `fallbackBrief` is used.
4. `composePrompt` builds labelled lines: Purpose, Idea, Hero, Scene, Composition, Camera, Light, Colour, Styling, Layout, Typography, Finish, Avoid.
5. `openai/gpt-image-2` renders **1920×1088** at **`low`** quality as webp, tagged `website-news-image`. Always set `image_size` and `quality`; the model default is landscape 4:3 and Fal default quality is `high`. Use the same queue pattern as Fintastic Worlds: submit, poll, copy the file. Text-in-image work uses GPT Image 2, not Flux or Gemini stills.
6. A Gemini vision check requires the planned headline once, correctly spelled, and rejects extra words, logos, deformities, gore and off-topic scenes. One further retry is allowed. Lettering repair with `openai/gpt-image-2/edit` is skipped because it regularly exceeds the worker time limit. If the only remaining issue is leftover title words, keep the generated thumbnail so the article is not left on a stock photo.
7. The thumbnail is copied to `media-images/<tenant>/website/news/` and saved on `news_articles.image_url`. Linked community posts receive the same URL in `message_refs.meta.imageUrl`. fal URLs are temporary.
8. Later retakes that already have a still should use `openai/gpt-image-2/edit` with the current image as a base ref and “keep everything, change only …”. New news and community images still start from text-to-image.

## Text mode

News cards, article heroes and community mailbox cards use **visual_led**:

- One headline of 2 to 4 words from the title, uppercase, spelled exactly, rendered once. Prefer a punchy hook over copying a long title.
- Optional subline of at most 4 words.
- Heavy condensed sans, white with a thick Cello `#243665` keyline.
- Face or hero on a third, 35 to 45 percent clear type space, 6 percent safe margin, readable at 320 px wide. Same energy as a YouTube thumbnail: one face, huge type, high contrast.
- Do not draw the B Covered logo, prices, phone numbers, URLs or extra labels. Do not complete the article title. Leftover title words fail the vision check. The page still shows the full title.
- If the first render is rejected for lettering, retry once with the check issues and repeat that only the planned headline may appear. Keep the thumbnail if leftover title words are the only remaining issue.

## Rules

- One specific visual idea from the article or post.
- Rotate `SHOTS` and skip recently used slots. Pass recent concepts to the director so ideas do not repeat.
- One look per image from `LOOKS`.
- Fictional South African people and places. At most one face. Right-hand-drive cars, traffic on the left.
- Trustworthy tone. Show risk through context. No panic clickbait, real people or companies, logos, readable plates or documents, injury or insurance clichés.
- Subtle Cello `#243665` and Vista `#8BD8BD` accents.
- Keep thumbnails bright and colourful. Prefer daylight. Use overcast only for weather, and still keep a bright break and colour in the subject. Avoid a grey, dull or underexposed wash.
- Cards, article heroes and community images display at 16:9 so the baked headline stays in frame.

## Cost and control

- Runs are logged in `research_runs` with `strategy_key = 'website_news_image'` and count against `news_daily_budget_usd`.
- Default quality is **`low`**. Live fal price for 1920×1080 low is about **$0.005**; one thumbnail is budgeted at about **$0.01** including the brief and check.
- Daily news and image spend is capped at **$1.00** (`news_daily_budget_usd`). Image generation stays admin-only.
- `website_settings.news_images_enabled` switches automatic thumbnails on or off for news and community.
- `news_articles.image_meta` holds the shot, look, concept, headline, prompt, model and cost. It is not readable by anonymous visitors.
- Images made in the news editor only go live when the admin saves.
- Community publish starts generation after the post is stored. Existing linked posts reuse the article image when one is already saved.
