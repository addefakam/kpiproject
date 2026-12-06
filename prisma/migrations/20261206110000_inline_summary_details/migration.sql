-- Gabatee Dameedhaan/Aanaadhaan: maqaa tuquun Gabaasni asuma jalatti banama
INSERT INTO "label" ("key", "text") SELECT 'dash.expand_hint', 'Gabaasa isaa asuma jalatti ilaaluuf maqaa tuqi; cufuuf ammas tuqi.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'dash.open_report', 'Fuula Gabaasaa addaatti bani' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'dash.loading', 'Fe''aa jira…' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
