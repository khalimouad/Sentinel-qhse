ALTER TABLE app.reports ADD COLUMN cause_tree jsonb NOT NULL DEFAULT '[]'::jsonb CHECK(jsonb_typeof(cause_tree)='array' AND jsonb_array_length(cause_tree)<=40);
GRANT UPDATE(cause_tree) ON app.reports TO sentinelle_app;
CREATE FUNCTION app.is_valid_safety_cause_tree(nodes jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE node jsonb; node_id uuid; root_id uuid; cursor_id uuid; ids uuid[]:=ARRAY[]::uuid[]; visited uuid[]; node_count integer; steps integer;
BEGIN
  IF nodes IS NULL OR jsonb_typeof(nodes)<>'array' THEN RETURN false; END IF;
  node_count:=jsonb_array_length(nodes);
  IF node_count>40 THEN RETURN false; END IF;
  IF node_count=0 THEN RETURN true; END IF;
  FOR node IN SELECT entry.value FROM jsonb_array_elements(nodes) AS entry(value) LOOP
    IF jsonb_typeof(node)<>'object' OR jsonb_object_length(node)<>3 OR NOT (node ? 'id') OR NOT (node ? 'parentId') OR NOT (node ? 'cause') OR jsonb_typeof(node->'id')<>'string' OR jsonb_typeof(node->'cause')<>'string' OR length(btrim(node->>'cause')) NOT BETWEEN 1 AND 500 OR (node->'parentId'<>'null'::jsonb AND (jsonb_typeof(node->'parentId')<>'string' OR node->>'parentId' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')) OR node->>'id' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN RETURN false; END IF;
    node_id:=(node->>'id')::uuid;
    IF node_id=ANY(ids) THEN RETURN false; END IF;
    ids:=array_append(ids,node_id);
  END LOOP;
  SELECT count(*),(array_agg((entry.value->>'id')::uuid))[1] INTO steps,root_id FROM jsonb_array_elements(nodes) AS entry(value) WHERE entry.value->'parentId'='null'::jsonb;
  IF steps<>1 THEN RETURN false; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(nodes) AS entry(value) WHERE entry.value->'parentId'<>'null'::jsonb AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(nodes) AS parent(value) WHERE (parent.value->>'id')::uuid=(entry.value->>'parentId')::uuid)) THEN RETURN false; END IF;
  FOR node IN SELECT entry.value FROM jsonb_array_elements(nodes) AS entry(value) LOOP
    cursor_id:=(node->>'id')::uuid;
    visited:=ARRAY[]::uuid[];
    FOR steps IN 1..node_count LOOP
      IF cursor_id=root_id THEN EXIT; END IF;
      IF cursor_id=ANY(visited) THEN RETURN false; END IF;
      visited:=array_append(visited,cursor_id);
      SELECT (entry.value->>'parentId')::uuid INTO cursor_id FROM jsonb_array_elements(nodes) AS entry(value) WHERE (entry.value->>'id')::uuid=cursor_id;
      IF cursor_id IS NULL THEN RETURN false; END IF;
    END LOOP;
    IF cursor_id<>root_id THEN RETURN false; END IF;
  END LOOP;
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION app.is_valid_safety_cause_tree(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.is_valid_safety_cause_tree(jsonb) TO sentinelle_app;
CREATE FUNCTION app.guard_safety_cause_tree() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
  IF jsonb_array_length(NEW.cause_tree)>0 AND NOT app.is_valid_safety_cause_tree(NEW.cause_tree) THEN
    RAISE EXCEPTION 'Safety report cause tree must contain unique connected nodes and one root' USING ERRCODE='23514';
  END IF;
  IF NEW.safety_related AND NEW.status IN ('action_plan','effectiveness_review','closed') AND jsonb_array_length(NEW.cause_tree)=0 THEN
    RAISE EXCEPTION 'Safety report cause tree is required before action planning' USING ERRCODE='23514';
  END IF;
  IF OLD.safety_related AND OLD.status IN ('action_plan','effectiveness_review','closed') AND NEW.cause_tree IS DISTINCT FROM OLD.cause_tree AND jsonb_array_length(NEW.cause_tree)=0 THEN
    RAISE EXCEPTION 'Safety report cause tree cannot be removed after action planning' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER safety_cause_tree_guard BEFORE UPDATE ON app.reports FOR EACH ROW EXECUTE FUNCTION app.guard_safety_cause_tree();
REVOKE ALL ON FUNCTION app.guard_safety_cause_tree() FROM PUBLIC,sentinelle_app;
