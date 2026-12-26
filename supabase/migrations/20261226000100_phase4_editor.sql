begin;

-- Phase 4 catalog seed. The local registry remains the runtime validation source;
-- these rows provide the physical foreign keys used by private project drafts.
insert into public.categories (slug, name, description, sort_order)
select v.slug, v.name, v.description, v.sort_order from (values
  ('birthday', 'Birthday wishes', 'A MAKE SMILE birthday wishes template', 1),
  ('romantic', 'Romantic proposals', 'A MAKE SMILE romantic proposals template', 2),
  ('valentines', 'Valentine''s Day', 'A MAKE SMILE valentine''s day template', 3),
  ('marriage', 'Marriage proposals', 'A MAKE SMILE marriage proposals template', 4),
  ('anniversary', 'Anniversary', 'A MAKE SMILE anniversary template', 5),
  ('forgiveness', 'Sorry & forgiveness', 'A MAKE SMILE sorry & forgiveness template', 6),
  ('love-letters', 'Love letters', 'A MAKE SMILE love letters template', 7),
  ('friendship', 'Friendship', 'A MAKE SMILE friendship template', 8),
  ('festival', 'Festival wishes', 'A MAKE SMILE festival wishes template', 9),
  ('congratulations', 'Congratulations', 'A MAKE SMILE congratulations template', 10),
  ('invitations', 'Invitations', 'A MAKE SMILE invitations template', 11),
  ('games', 'Interactive games', 'A MAKE SMILE interactive games template', 12),
  ('surprises', 'Special surprises', 'A MAKE SMILE special surprises template', 13)
) as v(slug, name, description, sort_order)
on conflict (slug) do nothing;

insert into public.templates (category_id, slug, name, description, thumbnail_path, preview_route, demo_route, status)
select c.id, v.slug, v.name, v.description, v.thumbnail_path, v.preview_route, v.demo_route, 'published'
from (values
  ('birthday-bloom', 'birthday', 'Birthday, beautifully said', 'A soft little birthday card with a wish waiting to be opened.', '/images/template-birthday-bloom.jpg', '/templates/birthday-bloom/demo', '/templates/birthday-bloom/demo'),
  ('proposal-letter', 'romantic', 'The question inside', 'A sealed letter for the question you have been carrying for a while.', '/images/template-proposal-letter.jpg', '/templates/proposal-letter/demo', '/templates/proposal-letter/demo'),
  ('valentines-heartbeat', 'valentines', 'A heartbeat just for you', 'A playful Valentine’s note with a heartbeat you can wake up.', '/images/template-valentines-heart.jpg', '/templates/valentines-heartbeat/demo', '/templates/valentines-heartbeat/demo'),
  ('marriage-promise', 'marriage', 'The forever, in three acts', 'A cinematic three-step proposal moment with rings, a question, and an answer.', '/images/template-marriage-rings.jpg', '/templates/marriage-promise/demo', '/templates/marriage-promise/demo'),
  ('anniversary-letter', 'anniversary', 'A lifetime in little moments', 'A tender photo-album story for all the ordinary days that became a lifetime.', '/images/template-anniversary-letter.jpg', '/templates/anniversary-letter/demo', '/templates/anniversary-letter/demo'),
  ('forgiveness-note', 'forgiveness', 'A gentle way back', 'A thoughtful apology unfolded one honest step at a time.', '/images/template-forgiveness-letter.jpg', '/templates/forgiveness-note/demo', '/templates/forgiveness-note/demo'),
  ('love-letter-pages', 'love-letters', 'Words worth keeping', 'A handwritten love letter gathered into three tender pages.', '/images/template-love-letter.jpg', '/templates/love-letter-pages/demo', '/templates/love-letter-pages/demo'),
  ('friendship-note', 'friendship', 'You make it brighter', 'A pocket-sized friendship note with a little joy to shuffle through.', '/images/template-friendship-note.jpg', '/templates/friendship-note/demo', '/templates/friendship-note/demo'),
  ('festival-lights', 'festival', 'A little festival magic', 'Light a diya and send a little warmth through the screen.', '/images/template-festival-lights.jpg', '/templates/festival-lights/demo', '/templates/festival-lights/demo'),
  ('congratulations-confetti', 'congratulations', 'Big news, lovely news', 'A bright little ceremony for a new job, a big win, or good news.', '/images/template-congratulations.jpg', '/templates/congratulations-confetti/demo', '/templates/congratulations-confetti/demo'),
  ('celebration-invite', 'invitations', 'Come for the moment', 'An invitation with a little anticipation built in.', '/images/template-celebration-invite.jpg', '/templates/celebration-invite/demo', '/templates/celebration-invite/demo'),
  ('memory-game', 'games', 'Find your matching memory', 'A real little matching game for a quiet moment with a friend.', '/images/template-memory-game.jpg', '/templates/memory-game/demo', '/templates/memory-game/demo'),
  ('surprise-ribbons', 'surprises', 'A surprise behind the ribbon', 'A magical gift-box moment where the ribbon chooses the surprise.', '/images/template-surprise-box.jpg', '/templates/surprise-ribbons/demo', '/templates/surprise-ribbons/demo')
) as v(slug, category_slug, name, description, thumbnail_path, preview_route, demo_route)
join public.categories c on c.slug = v.category_slug
on conflict (slug) do nothing;

insert into public.template_versions (template_id, version_number, configuration, status)
select t.id, v.version_number, v.configuration, 'published'
from (values
  ('birthday-bloom', 1, '{"theme":"blush","layout":"card","accent":"#a43f58"}'::jsonb),
  ('proposal-letter', 1, '{"theme":"rose","layout":"letter","accent":"#9b5b78"}'::jsonb),
  ('valentines-heartbeat', 1, '{"theme":"valentine","layout":"story","accent":"#a43f58"}'::jsonb),
  ('marriage-promise', 1, '{"theme":"midnight","layout":"story","accent":"#c49a45"}'::jsonb),
  ('anniversary-letter', 2, '{"theme":"sage","layout":"letter","accent":"#587461"}'::jsonb),
  ('forgiveness-note', 1, '{"theme":"morning","layout":"letter","accent":"#55758a"}'::jsonb),
  ('love-letter-pages', 1, '{"theme":"burgundy","layout":"letter","accent":"#8f3f58"}'::jsonb),
  ('friendship-note', 2, '{"theme":"mint","layout":"card","accent":"#39745b"}'::jsonb),
  ('festival-lights', 1, '{"theme":"marigold","layout":"card","accent":"#9a681d"}'::jsonb),
  ('congratulations-confetti', 1, '{"theme":"confetti","layout":"story","accent":"#315f8a"}'::jsonb),
  ('celebration-invite', 1, '{"theme":"blush","layout":"invitation","accent":"#8c5a78"}'::jsonb),
  ('memory-game', 1, '{"theme":"game","layout":"game","accent":"#5b4b8a"}'::jsonb),
  ('surprise-ribbons', 1, '{"theme":"dream","layout":"surprise","accent":"#765083"}'::jsonb)
) as v(slug, version_number, configuration)
join public.templates t on t.slug = v.slug
on conflict (template_id, version_number) do nothing;

insert into public.template_schemas (template_version_id, content_schema, editable_fields, customization_schema)
select tv.id, v.content_schema, v.editable_fields, v.customization_schema
from (values
  ('birthday-bloom', 1, '{"type":"object","additionalProperties":false,"required":["recipient","message","wish"],"properties":{"recipient":{"type":"string","maxLength":60},"message":{"type":"string","maxLength":280},"wish":{"type":"string","maxLength":180}}}'::jsonb, '[{"key":"recipient","label":"Recipient","type":"text","required":true,"maxLength":60},{"key":"message","label":"Birthday message","type":"textarea","required":true,"maxLength":280},{"key":"wish","label":"Hidden wish","type":"textarea","required":true,"maxLength":180}]'::jsonb, '{"allowedFonts":["display","hand"],"allowedColors":["#a43f58","#f2b84b","#633a5d"],"allowedMedia":["image/jpeg","image/png","image/webp","image/avif","audio/mpeg","audio/wav","audio/ogg"],"allowedLayouts":["card","letter","invitation","story","game","surprise"],"defaultSettings":{"theme":"blush","layout":"card","accent":"#a43f58","font":"display","images":[],"sections":[{"id":"section-1","label":"Recipient","fieldKey":"recipient","enabled":true},{"id":"section-2","label":"Birthday message","fieldKey":"message","enabled":true},{"id":"section-3","label":"Hidden wish","fieldKey":"wish","enabled":true}],"effects":{"entrance":"fade","floatingHearts":false,"confetti":false,"scrollReveal":true,"pageTransition":"fade"},"audio":{"enabled":false,"volume":0.45,"asset":null},"button":{"enabled":true,"label":"Keep this memory","action":"copy"}}}'::jsonb),
  ('proposal-letter', 1, '{"type":"object","additionalProperties":false,"required":["recipient","question","letter"],"properties":{"recipient":{"type":"string","maxLength":60},"question":{"type":"string","maxLength":120},"letter":{"type":"string","maxLength":420}}}'::jsonb, '[{"key":"recipient","label":"Recipient","type":"text","required":true,"maxLength":60},{"key":"question","label":"The question","type":"textarea","required":true,"maxLength":120},{"key":"letter","label":"Letter","type":"textarea","required":true,"maxLength":420}]'::jsonb, '{"allowedFonts":["display","editorial","hand"],"allowedColors":["#9b5b78","#e85d75","#633a5d"],"allowedMedia":["image/jpeg","image/png","image/webp","image/avif","audio/mpeg","audio/wav","audio/ogg"],"allowedLayouts":["card","letter","invitation","story","game","surprise"],"defaultSettings":{"theme":"rose","layout":"letter","accent":"#9b5b78","font":"editorial","images":[],"sections":[{"id":"section-1","label":"Recipient","fieldKey":"recipient","enabled":true},{"id":"section-2","label":"The question","fieldKey":"question","enabled":true},{"id":"section-3","label":"Letter","fieldKey":"letter","enabled":true}],"effects":{"entrance":"fade","floatingHearts":false,"confetti":false,"scrollReveal":true,"pageTransition":"fade"},"audio":{"enabled":false,"volume":0.45,"asset":null},"button":{"enabled":true,"label":"Keep this memory","action":"copy"}}}'::jsonb),
  ('valentines-heartbeat', 1, '{"type":"object","additionalProperties":false,"required":["recipient","greeting","note"],"properties":{"recipient":{"type":"string","maxLength":60},"greeting":{"type":"string","maxLength":120},"note":{"type":"string","maxLength":280}}}'::jsonb, '[{"key":"recipient","label":"Recipient","type":"text","required":true,"maxLength":60},{"key":"greeting","label":"Greeting","type":"text","required":true,"maxLength":120},{"key":"note","label":"Love note","type":"textarea","required":true,"maxLength":280}]'::jsonb, '{"allowedFonts":["display","editorial","hand"],"allowedColors":["#a43f58","#e85d75","#633a5d"],"allowedMedia":["image/jpeg","image/png","image/webp","image/avif","audio/mpeg","audio/wav","audio/ogg"],"allowedLayouts":["card","letter","invitation","story","game","surprise"],"defaultSettings":{"theme":"valentine","layout":"story","accent":"#a43f58","font":"editorial","images":[],"sections":[{"id":"section-1","label":"Recipient","fieldKey":"recipient","enabled":true},{"id":"section-2","label":"Greeting","fieldKey":"greeting","enabled":true},{"id":"section-3","label":"Love note","fieldKey":"note","enabled":true}],"effects":{"entrance":"fade","floatingHearts":false,"confetti":false,"scrollReveal":true,"pageTransition":"fade"},"audio":{"enabled":false,"volume":0.45,"asset":null},"button":{"enabled":true,"label":"Keep this memory","action":"copy"}}}'::jsonb),
  ('marriage-promise', 1, '{"type":"object","additionalProperties":false,"required":["recipient","question","promise","answer"],"properties":{"recipient":{"type":"string","maxLength":60},"question":{"type":"string","maxLength":140},"promise":{"type":"string","maxLength":280},"answer":{"type":"string","maxLength":180}}}'::jsonb, '[{"key":"recipient","label":"Recipient","type":"text","required":true,"maxLength":60},{"key":"question","label":"Proposal question","type":"textarea","required":true,"maxLength":140},{"key":"promise","label":"Promise","type":"textarea","required":true,"maxLength":280},{"key":"answer","label":"Sample answer","type":"textarea","required":true,"maxLength":180}]'::jsonb, '{"allowedFonts":["display","editorial"],"allowedColors":["#c49a45","#fff9f2","#9b5b78"],"allowedMedia":["image/jpeg","image/png","image/webp","image/avif","audio/mpeg","audio/wav","audio/ogg"],"allowedLayouts":["card","letter","invitation","story","game","surprise"],"defaultSettings":{"theme":"midnight","layout":"story","accent":"#c49a45","font":"editorial","images":[],"sections":[{"id":"section-1","label":"Recipient","fieldKey":"recipient","enabled":true},{"id":"section-2","label":"Proposal question","fieldKey":"question","enabled":true},{"id":"section-3","label":"Promise","fieldKey":"promise","enabled":true},{"id":"section-4","label":"Sample answer","fieldKey":"answer","enabled":true}],"effects":{"entrance":"fade","floatingHearts":false,"confetti":false,"scrollReveal":true,"pageTransition":"fade"},"audio":{"enabled":false,"volume":0.45,"asset":null},"button":{"enabled":true,"label":"Keep this memory","action":"copy"}}}'::jsonb),
  ('anniversary-letter', 2, '{"type":"object","additionalProperties":false,"required":["recipient","memory","secondMemory","note"],"properties":{"recipient":{"type":"string","maxLength":60},"memory":{"type":"string","maxLength":360},"secondMemory":{"type":"string","maxLength":360},"note":{"type":"string","maxLength":240}}}'::jsonb, '[{"key":"recipient","label":"Couple or recipient","type":"text","required":true,"maxLength":60},{"key":"memory","label":"First memory","type":"textarea","required":true,"maxLength":360},{"key":"secondMemory","label":"Second memory","type":"textarea","required":true,"maxLength":360},{"key":"note","label":"Closing note","type":"textarea","required":true,"maxLength":240}]'::jsonb, '{"allowedFonts":["display","editorial","hand"],"allowedColors":["#587461","#c78a36","#633a5d"],"allowedMedia":["image/jpeg","image/png","image/webp","image/avif","audio/mpeg","audio/wav","audio/ogg"],"allowedLayouts":["card","letter","invitation","story","game","surprise"],"defaultSettings":{"theme":"sage","layout":"letter","accent":"#587461","font":"display","images":[],"sections":[{"id":"section-1","label":"Couple or recipient","fieldKey":"recipient","enabled":true},{"id":"section-2","label":"First memory","fieldKey":"memory","enabled":true},{"id":"section-3","label":"Second memory","fieldKey":"secondMemory","enabled":true},{"id":"section-4","label":"Closing note","fieldKey":"note","enabled":true}],"effects":{"entrance":"fade","floatingHearts":false,"confetti":false,"scrollReveal":true,"pageTransition":"fade"},"audio":{"enabled":false,"volume":0.45,"asset":null},"button":{"enabled":true,"label":"Keep this memory","action":"copy"}}}'::jsonb),
  ('forgiveness-note', 1, '{"type":"object","additionalProperties":false,"required":["recipient","apology","promise","hope"],"properties":{"recipient":{"type":"string","maxLength":60},"apology":{"type":"string","maxLength":300},"promise":{"type":"string","maxLength":300},"hope":{"type":"string","maxLength":300}}}'::jsonb, '[{"key":"recipient","label":"Recipient","type":"text","required":true,"maxLength":60},{"key":"apology","label":"Own your part","type":"textarea","required":true,"maxLength":300},{"key":"promise","label":"Promise to listen","type":"textarea","required":true,"maxLength":300},{"key":"hope","label":"A gentle way forward","type":"textarea","required":true,"maxLength":300}]'::jsonb, '{"allowedFonts":["display","hand","editorial"],"allowedColors":["#55758a","#78917d","#633a5d"],"allowedMedia":["image/jpeg","image/png","image/webp","image/avif","audio/mpeg","audio/wav","audio/ogg"],"allowedLayouts":["card","letter","invitation","story","game","surprise"],"defaultSettings":{"theme":"morning","layout":"letter","accent":"#55758a","font":"hand","images":[],"sections":[{"id":"section-1","label":"Recipient","fieldKey":"recipient","enabled":true},{"id":"section-2","label":"Own your part","fieldKey":"apology","enabled":true},{"id":"section-3","label":"Promise to listen","fieldKey":"promise","enabled":true},{"id":"section-4","label":"A gentle way forward","fieldKey":"hope","enabled":true}],"effects":{"entrance":"fade","floatingHearts":false,"confetti":false,"scrollReveal":true,"pageTransition":"fade"},"audio":{"enabled":false,"volume":0.45,"asset":null},"button":{"enabled":true,"label":"Keep this memory","action":"copy"}}}'::jsonb),
  ('love-letter-pages', 1, '{"type":"object","additionalProperties":false,"required":["recipient","opening","middle","closing"],"properties":{"recipient":{"type":"string","maxLength":60},"opening":{"type":"string","maxLength":280},"middle":{"type":"string","maxLength":360},"closing":{"type":"string","maxLength":280}}}'::jsonb, '[{"key":"recipient","label":"Recipient","type":"text","required":true,"maxLength":60},{"key":"opening","label":"Opening page","type":"textarea","required":true,"maxLength":280},{"key":"middle","label":"Middle page","type":"textarea","required":true,"maxLength":360},{"key":"closing","label":"Closing page","type":"textarea","required":true,"maxLength":280}]'::jsonb, '{"allowedFonts":["display","editorial","hand"],"allowedColors":["#8f3f58","#c49a45","#633a5d"],"allowedMedia":["image/jpeg","image/png","image/webp","image/avif","audio/mpeg","audio/wav","audio/ogg"],"allowedLayouts":["card","letter","invitation","story","game","surprise"],"defaultSettings":{"theme":"burgundy","layout":"letter","accent":"#8f3f58","font":"hand","images":[],"sections":[{"id":"section-1","label":"Recipient","fieldKey":"recipient","enabled":true},{"id":"section-2","label":"Opening page","fieldKey":"opening","enabled":true},{"id":"section-3","label":"Middle page","fieldKey":"middle","enabled":true},{"id":"section-4","label":"Closing page","fieldKey":"closing","enabled":true}],"effects":{"entrance":"fade","floatingHearts":false,"confetti":false,"scrollReveal":true,"pageTransition":"fade"},"audio":{"enabled":false,"volume":0.45,"asset":null},"button":{"enabled":true,"label":"Keep this memory","action":"copy"}}}'::jsonb),
  ('friendship-note', 2, '{"type":"object","additionalProperties":false,"required":["recipient","laugh","listen","remember"],"properties":{"recipient":{"type":"string","maxLength":60},"laugh":{"type":"string","maxLength":240},"listen":{"type":"string","maxLength":240},"remember":{"type":"string","maxLength":240}}}'::jsonb, '[{"key":"recipient","label":"Friend","type":"text","required":true,"maxLength":60},{"key":"laugh","label":"The laugh","type":"textarea","required":true,"maxLength":240},{"key":"listen","label":"The listener","type":"textarea","required":true,"maxLength":240},{"key":"remember","label":"The reminder","type":"textarea","required":true,"maxLength":240}]'::jsonb, '{"allowedFonts":["display","hand"],"allowedColors":["#39745b","#d96f86","#633a5d"],"allowedMedia":["image/jpeg","image/png","image/webp","image/avif","audio/mpeg","audio/wav","audio/ogg"],"allowedLayouts":["card","letter","invitation","story","game","surprise"],"defaultSettings":{"theme":"mint","layout":"card","accent":"#39745b","font":"hand","images":[],"sections":[{"id":"section-1","label":"Friend","fieldKey":"recipient","enabled":true},{"id":"section-2","label":"The laugh","fieldKey":"laugh","enabled":true},{"id":"section-3","label":"The listener","fieldKey":"listen","enabled":true},{"id":"section-4","label":"The reminder","fieldKey":"remember","enabled":true}],"effects":{"entrance":"fade","floatingHearts":false,"confetti":false,"scrollReveal":true,"pageTransition":"fade"},"audio":{"enabled":false,"volume":0.45,"asset":null},"button":{"enabled":true,"label":"Keep this memory","action":"copy"}}}'::jsonb),
  ('festival-lights', 1, '{"type":"object","additionalProperties":false,"required":["recipient","greeting","wish"],"properties":{"recipient":{"type":"string","maxLength":60},"greeting":{"type":"string","maxLength":120},"wish":{"type":"string","maxLength":240}}}'::jsonb, '[{"key":"recipient","label":"Recipient","type":"text","required":true,"maxLength":60},{"key":"greeting","label":"Festival greeting","type":"text","required":true,"maxLength":120},{"key":"wish","label":"Festival wish","type":"textarea","required":true,"maxLength":240}]'::jsonb, '{"allowedFonts":["display","hand","editorial"],"allowedColors":["#9a681d","#d96f86","#633a5d"],"allowedMedia":["image/jpeg","image/png","image/webp","image/avif","audio/mpeg","audio/wav","audio/ogg"],"allowedLayouts":["card","letter","invitation","story","game","surprise"],"defaultSettings":{"theme":"marigold","layout":"card","accent":"#9a681d","font":"display","images":[],"sections":[{"id":"section-1","label":"Recipient","fieldKey":"recipient","enabled":true},{"id":"section-2","label":"Festival greeting","fieldKey":"greeting","enabled":true},{"id":"section-3","label":"Festival wish","fieldKey":"wish","enabled":true}],"effects":{"entrance":"fade","floatingHearts":false,"confetti":false,"scrollReveal":true,"pageTransition":"fade"},"audio":{"enabled":false,"volume":0.45,"asset":null},"button":{"enabled":true,"label":"Keep this memory","action":"copy"}}}'::jsonb),
  ('congratulations-confetti', 1, '{"type":"object","additionalProperties":false,"required":["recipient","achievement","message"],"properties":{"recipient":{"type":"string","maxLength":60},"achievement":{"type":"string","maxLength":160},"message":{"type":"string","maxLength":280}}}'::jsonb, '[{"key":"recipient","label":"Recipient","type":"text","required":true,"maxLength":60},{"key":"achievement","label":"The big news","type":"text","required":true,"maxLength":160},{"key":"message","label":"Congratulations message","type":"textarea","required":true,"maxLength":280}]'::jsonb, '{"allowedFonts":["display","hand"],"allowedColors":["#315f8a","#f2b84b","#a43f58"],"allowedMedia":["image/jpeg","image/png","image/webp","image/avif","audio/mpeg","audio/wav","audio/ogg"],"allowedLayouts":["card","letter","invitation","story","game","surprise"],"defaultSettings":{"theme":"confetti","layout":"story","accent":"#315f8a","font":"display","images":[],"sections":[{"id":"section-1","label":"Recipient","fieldKey":"recipient","enabled":true},{"id":"section-2","label":"The big news","fieldKey":"achievement","enabled":true},{"id":"section-3","label":"Congratulations message","fieldKey":"message","enabled":true}],"effects":{"entrance":"fade","floatingHearts":false,"confetti":false,"scrollReveal":true,"pageTransition":"fade"},"audio":{"enabled":false,"volume":0.45,"asset":null},"button":{"enabled":true,"label":"Keep this memory","action":"copy"}}}'::jsonb),
  ('celebration-invite', 1, '{"type":"object","additionalProperties":false,"required":["recipient","event","details"],"properties":{"recipient":{"type":"string","maxLength":60},"event":{"type":"string","maxLength":120},"details":{"type":"string","maxLength":280}}}'::jsonb, '[{"key":"recipient","label":"Invitation label","type":"text","required":true,"maxLength":60},{"key":"event","label":"Event name","type":"text","required":true,"maxLength":120},{"key":"details","label":"Date, time, and place","type":"textarea","required":true,"maxLength":280}]'::jsonb, '{"allowedFonts":["display","editorial","hand"],"allowedColors":["#8c5a78","#c78a36","#633a5d"],"allowedMedia":["image/jpeg","image/png","image/webp","image/avif","audio/mpeg","audio/wav","audio/ogg"],"allowedLayouts":["card","letter","invitation","story","game","surprise"],"defaultSettings":{"theme":"blush","layout":"invitation","accent":"#8c5a78","font":"editorial","images":[],"sections":[{"id":"section-1","label":"Invitation label","fieldKey":"recipient","enabled":true},{"id":"section-2","label":"Event name","fieldKey":"event","enabled":true},{"id":"section-3","label":"Date, time, and place","fieldKey":"details","enabled":true}],"effects":{"entrance":"fade","floatingHearts":false,"confetti":false,"scrollReveal":true,"pageTransition":"fade"},"audio":{"enabled":false,"volume":0.45,"asset":null},"button":{"enabled":true,"label":"Keep this memory","action":"copy"}}}'::jsonb),
  ('memory-game', 1, '{"type":"object","additionalProperties":false,"required":["recipient","title","message","winMessage"],"properties":{"recipient":{"type":"string","maxLength":60},"title":{"type":"string","maxLength":100},"message":{"type":"string","maxLength":220},"winMessage":{"type":"string","maxLength":240}}}'::jsonb, '[{"key":"recipient","label":"Player or recipient","type":"text","required":true,"maxLength":60},{"key":"title","label":"Game title","type":"text","required":true,"maxLength":100},{"key":"message","label":"Game instructions","type":"textarea","required":true,"maxLength":220},{"key":"winMessage","label":"Win message","type":"textarea","required":true,"maxLength":240}]'::jsonb, '{"allowedFonts":["display","editorial"],"allowedColors":["#5b4b8a","#39745b","#c49a45"],"allowedMedia":["image/jpeg","image/png","image/webp","image/avif","audio/mpeg","audio/wav","audio/ogg"],"allowedLayouts":["card","letter","invitation","story","game","surprise"],"defaultSettings":{"theme":"game","layout":"game","accent":"#5b4b8a","font":"display","images":[],"sections":[{"id":"section-1","label":"Player or recipient","fieldKey":"recipient","enabled":true},{"id":"section-2","label":"Game title","fieldKey":"title","enabled":true},{"id":"section-3","label":"Game instructions","fieldKey":"message","enabled":true},{"id":"section-4","label":"Win message","fieldKey":"winMessage","enabled":true}],"effects":{"entrance":"fade","floatingHearts":false,"confetti":false,"scrollReveal":true,"pageTransition":"fade"},"audio":{"enabled":false,"volume":0.45,"asset":null},"button":{"enabled":true,"label":"Keep this memory","action":"copy"}}}'::jsonb),
  ('surprise-ribbons', 1, '{"type":"object","additionalProperties":false,"required":["recipient","clue","first","second","third","keep"],"properties":{"recipient":{"type":"string","maxLength":60},"clue":{"type":"string","maxLength":180},"first":{"type":"string","maxLength":240},"second":{"type":"string","maxLength":240},"third":{"type":"string","maxLength":240},"keep":{"type":"string","maxLength":180}}}'::jsonb, '[{"key":"recipient","label":"Recipient","type":"text","required":true,"maxLength":60},{"key":"clue","label":"A little clue","type":"textarea","required":true,"maxLength":180},{"key":"first","label":"Blue ribbon surprise","type":"textarea","required":true,"maxLength":240},{"key":"second","label":"Golden ribbon surprise","type":"textarea","required":true,"maxLength":240},{"key":"third","label":"Rose ribbon surprise","type":"textarea","required":true,"maxLength":240},{"key":"keep","label":"The best part","type":"textarea","required":true,"maxLength":180}]'::jsonb, '{"allowedFonts":["display","editorial","hand"],"allowedColors":["#765083","#c49a45","#a43f58"],"allowedMedia":["image/jpeg","image/png","image/webp","image/avif","audio/mpeg","audio/wav","audio/ogg"],"allowedLayouts":["card","letter","invitation","story","game","surprise"],"defaultSettings":{"theme":"dream","layout":"surprise","accent":"#765083","font":"editorial","images":[],"sections":[{"id":"section-1","label":"Recipient","fieldKey":"recipient","enabled":true},{"id":"section-2","label":"A little clue","fieldKey":"clue","enabled":true},{"id":"section-3","label":"Blue ribbon surprise","fieldKey":"first","enabled":true},{"id":"section-4","label":"Golden ribbon surprise","fieldKey":"second","enabled":true},{"id":"section-5","label":"Rose ribbon surprise","fieldKey":"third","enabled":true},{"id":"section-6","label":"The best part","fieldKey":"keep","enabled":true}],"effects":{"entrance":"fade","floatingHearts":false,"confetti":false,"scrollReveal":true,"pageTransition":"fade"},"audio":{"enabled":false,"volume":0.45,"asset":null},"button":{"enabled":true,"label":"Keep this memory","action":"copy"}}}'::jsonb)
) as v(slug, version_number, content_schema, editable_fields, customization_schema)
join public.templates t on t.slug = v.slug
join public.template_versions tv on tv.template_id = t.id and tv.version_number = v.version_number
on conflict (template_version_id) do nothing;

update public.templates t set current_version_id = tv.id
from public.template_versions tv
where tv.template_id = t.id and tv.status = 'published' and t.current_version_id is null
  and tv.version_number = (select max(candidate.version_number) from public.template_versions candidate where candidate.template_id = t.id);


-- Private media now supports the same bounded size limit for approved audio.
alter table public.project_assets drop constraint if exists project_assets_media_type_check;
alter table public.project_assets add constraint project_assets_media_type_check check (
  media_type in ('image/jpeg', 'image/png', 'image/webp', 'image/avif', 'audio/mpeg', 'audio/wav', 'audio/ogg')
);
update storage.buckets set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'audio/mpeg', 'audio/wav', 'audio/ogg'] where id = 'project-assets';

create or replace function public.register_project_asset(p_project_id uuid, p_storage_path text, p_media_type text, p_byte_size bigint)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user_id uuid := auth.uid(); v_asset_id uuid;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if not exists (select 1 from public.user_projects p where p.id = p_project_id and p.owner_id = v_user_id) then raise exception 'Project not found'; end if;
  if not exists (select 1 from public.access_entitlements e where e.project_id = p_project_id and e.user_id = v_user_id and e.status = 'active' and e.expires_at > now()) then raise exception 'Active editing access required'; end if;
  if p_storage_path is null or char_length(p_storage_path) > 1024 or p_storage_path like '/%' or p_storage_path like '%..%'
    or array_length(storage.foldername(p_storage_path), 1) <> 2 or (storage.foldername(p_storage_path))[1] <> v_user_id::text
    or (storage.foldername(p_storage_path))[2] <> p_project_id::text or storage.filename(p_storage_path) = '' then raise exception 'Invalid asset path'; end if;
  if p_media_type not in ('image/jpeg', 'image/png', 'image/webp', 'image/avif', 'audio/mpeg', 'audio/wav', 'audio/ogg') then raise exception 'Unsupported media type'; end if;
  if p_byte_size is null or p_byte_size < 1 or p_byte_size > 10485760 then raise exception 'Invalid asset size'; end if;
  insert into public.project_assets (project_id, uploaded_by, bucket_id, storage_path, media_type, byte_size)
  values (p_project_id, v_user_id, 'project-assets', p_storage_path, p_media_type, p_byte_size) returning id into v_asset_id;
  return v_asset_id;
end;
$$;

create or replace function public.create_editor_project(p_template_slug text, p_title text, p_content jsonb, p_settings jsonb)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user_id uuid := auth.uid(); v_template_id uuid; v_version_id uuid; v_project_id uuid;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_title is null or char_length(btrim(p_title)) not between 1 and 120 then raise exception 'Invalid project title'; end if;
  if p_content is null or p_settings is null or jsonb_typeof(p_content) <> 'object' or jsonb_typeof(p_settings) <> 'object' then raise exception 'Invalid draft shape'; end if;
  select t.id, tv.id into v_template_id, v_version_id from public.templates t join public.template_versions tv on tv.template_id = t.id
  where t.slug = p_template_slug and t.status = 'published' and tv.status = 'published' and t.current_version_id = tv.id;
  if v_template_id is null or v_version_id is null then raise exception 'Template not found'; end if;
  insert into public.user_projects (owner_id, template_id, template_version_id, title, content, settings)
  values (v_user_id, v_template_id, v_version_id, btrim(p_title), p_content, p_settings) returning id into v_project_id;
  insert into public.project_versions (project_id, version_number, template_version_id, content, settings, status, created_by)
  values (v_project_id, 1, v_version_id, p_content, p_settings, 'draft', v_user_id);
  return v_project_id;
end;
$$;

create or replace function public.get_editor_project(p_project_id uuid)
returns table (id uuid, owner_id uuid, template_slug text, template_version_number integer, title text, content jsonb, settings jsonb, status text, access_expires_at timestamptz, updated_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select p.id, p.owner_id, t.slug, tv.version_number, p.title, p.content, p.settings, p.status, p.access_expires_at, p.updated_at
from public.user_projects p join public.templates t on t.id = p.template_id join public.template_versions tv on tv.id = p.template_version_id
  where p.id = p_project_id and p.owner_id = (select auth.uid());
$$;

create or replace function public.save_editor_project(p_project_id uuid, p_title text, p_content jsonb, p_settings jsonb, p_create_version boolean)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user_id uuid := auth.uid(); v_template_version_id uuid; v_next_version integer;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if not exists (select 1 from public.user_projects p where p.id = p_project_id and p.owner_id = v_user_id) then raise exception 'Project not found'; end if;
  if not exists (select 1 from public.access_entitlements e where e.project_id = p_project_id and e.user_id = v_user_id and e.status = 'active' and e.expires_at > now()) then raise exception 'Active editing access required'; end if;
  if p_title is null or char_length(btrim(p_title)) not between 1 and 120 then raise exception 'Invalid project title'; end if;
  if p_content is null or p_settings is null or jsonb_typeof(p_content) <> 'object' or jsonb_typeof(p_settings) <> 'object' then raise exception 'Invalid draft shape'; end if;
  perform pg_advisory_xact_lock(hashtext(p_project_id::text)::bigint);
  select template_version_id into v_template_version_id from public.user_projects where id = p_project_id;
  update public.user_projects set title = btrim(p_title), content = p_content, settings = p_settings, updated_at = now() where id = p_project_id and owner_id = v_user_id;
  if coalesce(p_create_version, false) then
    select coalesce(max(version_number), 0) + 1 into v_next_version from public.project_versions where project_id = p_project_id;
    insert into public.project_versions (project_id, version_number, template_version_id, content, settings, status, created_by)
    values (p_project_id, v_next_version, v_template_version_id, p_content, p_settings, 'draft', v_user_id);
  end if;
  return p_project_id;
end;
$$;

create or replace function public.restore_editor_version(p_project_id uuid, p_version_id uuid)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user_id uuid := auth.uid(); v_content jsonb; v_settings jsonb; v_template_version_id uuid; v_next_version integer;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if not exists (select 1 from public.user_projects p where p.id = p_project_id and p.owner_id = v_user_id) then raise exception 'Project not found'; end if;
  if not exists (select 1 from public.access_entitlements e where e.project_id = p_project_id and e.user_id = v_user_id and e.status = 'active' and e.expires_at > now()) then raise exception 'Active editing access required'; end if;
  select v.content, v.settings, v.template_version_id into v_content, v_settings, v_template_version_id from public.project_versions v where v.id = p_version_id and v.project_id = p_project_id;
  if v_template_version_id is null then raise exception 'Version not found'; end if;
  perform pg_advisory_xact_lock(hashtext(p_project_id::text)::bigint);
  update public.user_projects set content = v_content, settings = v_settings, updated_at = now() where id = p_project_id and owner_id = v_user_id;
  select coalesce(max(version_number), 0) + 1 into v_next_version from public.project_versions where project_id = p_project_id;
  insert into public.project_versions (project_id, version_number, template_version_id, content, settings, status, created_by)
  values (p_project_id, v_next_version, v_template_version_id, v_content, v_settings, 'draft', v_user_id);
  return p_project_id;
end;
$$;

revoke all on function public.register_project_asset(uuid, text, text, bigint) from public, anon, authenticated;
revoke all on function public.create_editor_project(text, text, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.get_editor_project(uuid) from public, anon, authenticated;
revoke all on function public.save_editor_project(uuid, text, jsonb, jsonb, boolean) from public, anon, authenticated;
revoke all on function public.restore_editor_version(uuid, uuid) from public, anon, authenticated;
grant execute on function public.register_project_asset(uuid, text, text, bigint) to authenticated, service_role;
grant execute on function public.create_editor_project(text, text, jsonb, jsonb) to authenticated, service_role;
grant execute on function public.get_editor_project(uuid) to authenticated, service_role;
grant execute on function public.save_editor_project(uuid, text, jsonb, jsonb, boolean) to authenticated, service_role;
grant execute on function public.restore_editor_version(uuid, uuid) to authenticated, service_role;

commit;
