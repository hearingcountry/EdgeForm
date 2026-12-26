# Hosted pilot operations

Use a separate Worker and D1 database. Keep this pilot invitation-only. The application has no platform-wide admin view of other creators’ responses.

## Configuration

- Set EDGEFORM_MODE to hosted and configure ADMIN_EMAILS for operators. Use a Cloudflare secret for CREATOR_EMAILS, a comma-separated list of invited Google accounts. A user who is on both lists has operator permissions. Remove an address from both to revoke creator access.
- Keep DEV_AUTH_BYPASS off in production. For local evaluation only, copy local.env.example to .dev.vars, append EDGEFORM_MODE=hosted and CREATOR_EMAILS=creator@example.com, then sign in with the local development form as that address.
- Configure OAuth and APP_SECRET as described in the [deployment guide](../README.md#deploy-to-cloudflare). Check /api/health after upgrades. A successful readiness check does not validate the external OAuth callback.
- Invite two test creators first. Each must be able to create, publish and export their own form. Verify private files, analytics and exports remain isolated. AI and automation configuration are reserved for operators.

## Limits and retention

The pilot checks 25 forms per owner, 1,000 responses per form and 25 MiB of uploaded files per form. All three limits are hard. Each check runs in the same D1 statement or batch as its insert, so concurrent requests cannot exceed them. A full form rejects a new response with 403 and a new upload with 413 `HOSTED_LIMIT`. Creation and duplication return 409 `FORM_LIMIT`. Deleting old data frees capacity. Self-host installations retain their normal provider limits.

An hourly Worker job sweeps up to 20 unclaimed uploads older than 24 hours, including old records from existing installations. Review unlinked files before deploying this version. Deleting a response also marks its attachments inaccessible immediately and schedules cleanup. Keep R2 connected until pending deletions have completed. Monitor storage usage, failed jobs and the age of the oldest pending deletion. Check D1 and R2 separately when restoring a backup.

## Support and offboarding

Give participants an operator contact before inviting them. Record reports using form ID and time, without copying answer contents. For abuse, pause invitations, close the reported form through the authorized owner or operator process and restrict traffic as needed. Revoking creator access alone does not unpublish an existing form.

## Abuse reports

Respondents send `POST /api/f/:slug/report` with `reason` (`spam`, `scam`, `harassment`, `illegal` or `other`) and optional `details` (up to 1,000 characters). Each IP may file 5 reports per form per hour. Above that limit, and for an unknown slug, the endpoint still returns 202 and stores nothing, so the reporter cannot tell. The IP is kept only as the salted hash used for submissions. Owners and admins list reports with `GET /api/forms/:id/reports` (newest first, without the hash) and set `status` to `open`, `reviewed` or `dismissed` with `PATCH /api/forms/:id/reports/:reportId`. Reports are removed with their form. The owner's responses page has a Laporan tab that lists them and sets reviewed or dismissed. There is no notification and no retention rule yet. Known gap: the limit counts before it inserts, so a burst of simultaneous requests can exceed 5.

## Account deletion

`DELETE /api/auth/users/:id` with the body `{"confirm":"DELETE"}` deletes one account. The account owner (their own id) or an administrator may call it; anyone else receives 403. It removes the user, its sessions, every form it owns, and those forms' fields, responses, uploads, funnel and delivery rows, then deletes the R2 objects of those uploads. Other owners' data is not touched. The account menu item Hapus akun opens a confirmation dialog that enables the button only after typing DELETE. Export designs first, and record any retention obligation for backups or third-party deliveries.

Known gaps: R2 deletion runs after the D1 rows are gone. A failed R2 delete is logged as `upload_object_cleanup_failed` and the object is not retried, because no D1 row points to it.

## Recovery and monitoring

Built: `/api/health` readiness, the hourly upload sweep (a failed run surfaces as a Worker job error), the R2 cleanup log event above, and `GET /api/admin/pilot-usage` for operators (counts and byte totals only; no answers, emails or file names). It reports pending deletions as a count only, because a deleted response clears the upload's timestamp, and it does not record failed sweep runs. Not built: alerts for failed jobs or old pending deletions, public registration, and hard billing limits. Restoring data relies on the platform's D1 and R2 recovery; this repository has no tested restore procedure.
