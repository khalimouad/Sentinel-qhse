ALTER TABLE app.document_versions DROP CONSTRAINT document_versions_status_check;
ALTER TABLE app.document_versions ADD CONSTRAINT document_versions_status_check
  CHECK(status IN ('draft','in_review','pending_approval','published','rejected','archived','withdrawn'));

DROP POLICY versions_read ON app.document_versions;
CREATE POLICY versions_read ON app.document_versions FOR SELECT USING (
  identity.has_site_access(tenant_id,site_id) AND
  (status IN ('published','archived','withdrawn') OR identity.actor_id() IN (author_id,reviewer_id,approver_id)));

CREATE OR REPLACE FUNCTION app.freeze_document_content() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_OP='UPDATE' AND OLD.status<>'draft' AND NEW.content IS DISTINCT FROM OLD.content THEN
    RAISE EXCEPTION 'Submitted document content is immutable' USING ERRCODE='23514';
  END IF;
  IF TG_OP='UPDATE' THEN
    IF OLD.status='draft' THEN
      IF identity.actor_id()<>OLD.author_id OR NEW.status NOT IN ('draft','in_review') THEN
        RAISE EXCEPTION 'Only the author may edit or submit a draft' USING ERRCODE='42501';
      END IF;
    ELSIF OLD.status='in_review' THEN
      IF identity.actor_id()<>OLD.reviewer_id OR NEW.status NOT IN ('pending_approval','rejected') THEN
        RAISE EXCEPTION 'Verification is reserved to the designated reviewer' USING ERRCODE='42501';
      END IF;
    ELSIF OLD.status='pending_approval' THEN
      IF identity.actor_id()<>OLD.approver_id OR NEW.status NOT IN ('published','rejected') THEN
        RAISE EXCEPTION 'Approval is reserved to the designated approver' USING ERRCODE='42501';
      END IF;
    ELSIF OLD.status='published' THEN
      IF NEW.status='archived' THEN
        IF NOT EXISTS (SELECT 1 FROM app.document_versions other WHERE other.document_id=OLD.document_id AND other.number>OLD.number AND other.status='pending_approval' AND other.approver_id=identity.actor_id()) THEN
          RAISE EXCEPTION 'A publication can only be archived when its replacement is approved' USING ERRCODE='23514';
        END IF;
      ELSIF NEW.status='withdrawn' THEN
        IF length(btrim(coalesce(NEW.decision_note,'')))=0 OR OLD.number<>(SELECT d.last_version FROM app.documents d WHERE d.tenant_id=OLD.tenant_id AND d.id=OLD.document_id) OR EXISTS(
          SELECT 1 FROM app.document_versions other WHERE other.document_id=OLD.document_id AND other.status IN ('draft','in_review','pending_approval')) THEN
          RAISE EXCEPTION 'A withdrawal requires a reason and no active replacement workflow' USING ERRCODE='23514';
        END IF;
      ELSE
        RAISE EXCEPTION 'Invalid published document transition' USING ERRCODE='23514';
      END IF;
    ELSE
      RAISE EXCEPTION 'Archived, withdrawn and rejected versions are immutable' USING ERRCODE='23514';
    END IF;
  END IF;
  NEW.content_sha256 := encode(sha256(convert_to(NEW.content,'UTF8')),'hex');
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION app.can_read_file_parent(target_tenant uuid,target_site uuid,target_version uuid,target_report uuid) RETURNS boolean
LANGUAGE sql STABLE SET search_path='' AS $$
  SELECT identity.has_site_access($1,$2) AND (
    ($3 IS NOT NULL AND EXISTS(SELECT 1 FROM app.document_versions v WHERE v.tenant_id=$1 AND v.site_id=$2 AND v.id=$3 AND
      (v.status IN ('published','archived','withdrawn') OR identity.actor_id() IN (v.author_id,v.reviewer_id,v.approver_id)))) OR
    ($4 IS NOT NULL AND EXISTS(SELECT 1 FROM app.reports r WHERE r.tenant_id=$1 AND r.site_id=$2 AND r.id=$4 AND
      (r.reported_by=identity.actor_id() OR identity.can_write_site($1,$2)))))
$$;

CREATE OR REPLACE FUNCTION app.lock_file_parent(target_tenant uuid,target_version uuid,target_report uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE document uuid;
BEGIN
  IF num_nonnulls(target_version,target_report)<>1 THEN RAISE EXCEPTION 'Invalid file parent' USING ERRCODE='23514'; END IF;
  IF target_version IS NOT NULL THEN
    SELECT document_id INTO document FROM app.document_versions WHERE tenant_id=target_tenant AND id=target_version AND identity.has_site_access(tenant_id,site_id)
      AND (status IN ('published','archived','withdrawn') OR identity.actor_id() IN (author_id,reviewer_id,approver_id));
    IF document IS NULL THEN RAISE EXCEPTION 'File parent unavailable' USING ERRCODE='42501'; END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended(document::text,0));
  ELSE
    PERFORM 1 FROM app.reports WHERE tenant_id=target_tenant AND id=target_report AND identity.has_site_access(tenant_id,site_id)
      AND (reported_by=identity.actor_id() OR identity.can_write_site(tenant_id,site_id)) FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'File parent unavailable' USING ERRCODE='42501'; END IF;
  END IF;
END $$;
