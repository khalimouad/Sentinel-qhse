ALTER TABLE app.process_indicators
  ADD COLUMN standard text NOT NULL DEFAULT '' CHECK (length(standard) <= 100);

-- Column-level INSERT privileges were deliberately used by the original
-- migration. Grant only the new column required by indicator creation/revision.
GRANT INSERT(standard) ON app.process_indicators TO sentinelle_app;
