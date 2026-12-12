\set ON_ERROR_STOP on

-- Keep all test rows inside a transaction so existing graphs are untouched.
BEGIN;

DO $$
DECLARE
  saved public.graphs%ROWTYPE;
  column_name text;
BEGIN
  INSERT INTO public.graphs (name, nodes, edges)
  VALUES ('Migration verification', '[]', '[]')
  RETURNING * INTO saved;

  IF saved.id IS NULL OR saved.version <> 1
     OR saved.labels <> '[]'::jsonb OR saved.collaborators <> '[]'::jsonb
     OR saved.created_at IS NULL OR saved.updated_at IS NULL THEN
    RAISE EXCEPTION 'Graph defaults failed';
  END IF;

  BEGIN
    INSERT INTO public.graphs (name, nodes, edges) VALUES (E' \t\n', '[]', '[]');
    RAISE EXCEPTION 'Blank name was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO public.graphs (name, nodes, edges) VALUES (repeat('x', 121), '[]', '[]');
    RAISE EXCEPTION 'Oversized name was accepted';
  EXCEPTION WHEN string_data_right_truncation THEN NULL;
  END;

  BEGIN
    UPDATE public.graphs SET version = 0 WHERE id = saved.id;
    RAISE EXCEPTION 'Nonpositive version was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  FOREACH column_name IN ARRAY ARRAY['nodes', 'edges', 'labels', 'collaborators'] LOOP
    BEGIN
      EXECUTE format('UPDATE public.graphs SET %I = ''{}''::jsonb WHERE id = $1', column_name)
        USING saved.id;
      RAISE EXCEPTION 'Non-array accepted in %', column_name;
    EXCEPTION WHEN check_violation THEN NULL;
    END;
  END LOOP;

  FOREACH column_name IN ARRAY ARRAY[
    'id', 'name', 'version', 'nodes', 'edges', 'labels', 'collaborators', 'created_at', 'updated_at'
  ] LOOP
    BEGIN
      EXECUTE format('UPDATE public.graphs SET %I = NULL WHERE id = $1', column_name)
        USING saved.id;
      RAISE EXCEPTION 'NULL accepted in %', column_name;
    EXCEPTION WHEN not_null_violation THEN NULL;
    END;
  END LOOP;

  BEGIN
    INSERT INTO public.graphs (id, name, nodes, edges) VALUES (saved.id, 'Duplicate', '[]', '[]');
    RAISE EXCEPTION 'Duplicate primary key was accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  UPDATE public.graphs SET share_slug = saved.id::text WHERE id = saved.id;
  BEGIN
    INSERT INTO public.graphs (name, nodes, edges, share_slug)
    VALUES ('Duplicate slug', '[]', '[]', saved.id::text);
    RAISE EXCEPTION 'Duplicate share slug was accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  INSERT INTO public.graphs (name, nodes, edges) VALUES ('Another private graph', '[]', '[]');
  RAISE NOTICE 'PASS: defaults, required fields, name limits, version, arrays, primary key, and sharing slug';
END $$;

ROLLBACK;
