# Hosted pilot operations

Use a separate Worker and D1 database. Keep this pilot invitation-only. The application has no platform-wide admin view of other creators’ responses.

## Configuration

- Set EDGEFORM_MODE to hosted and configure ADMIN_EMAILS for operators. Use a Cloudflare secret for CREATOR_EMAILS, a comma-separated list of invited Google accounts. A user who is on both lists has operator permissions. Remove an address from both to revoke creator access.
- Keep DEV_AUTH_BYPASS off in production. For local evaluation only, copy local.env.example to .dev.vars, append EDGEFORM_MODE=hosted and CREATOR_EMAILS=creator@example.com, then sign in with the local development form as that address.
- Configure OAuth and APP_SECRET as described in the [deployment guide](../README.md#deploy-to-cloudflare). Check /api/health after upgrades. A successful readiness check does not validate the external OAuth callback.
- Invite two test creators first. Each must be able to create, publish and export their own form. Verify private files, analytics and exports remain isolated. AI and automation configuration are reserved for operators.

## Limits and retention

The pilot checks 25 forms per owner, 1,000 responses per form and 25 MiB of uploaded files per form. These are soft preflight limits. Concurrent requests may overshoot them. Deleting old data frees capacity. Self-host installations retain their normal provider limits.

An hourly Worker job sweeps up to 20 unclaimed uploads older than 24 hours, including old records from existing installations. Review unlinked files before deploying this version. Deleting a response also marks its attachments inaccessible immediately and schedules cleanup. Keep R2 connected until pending deletions have completed. Monitor storage usage, failed jobs and the age of the oldest pending deletion. Check D1 and R2 separately when restoring a backup.

## Support and offboarding

Give participants an operator contact before inviting them. Record reports using form ID and time, without copying answer contents. For abuse, pause invitations, close the reported form through the authorized owner or operator process and restrict traffic as needed. Revoking creator access alone does not unpublish an existing form.

For account closure, confirm ownership, close forms and offer export. Have the authorized owner remove forms while they retain access. Confirm that attachments have been removed from R2, revoke both grants and remove remaining account and session records through the operator's approved data-deletion process. Record any retention obligation for backups or third-party deliveries. Automated account removal, public registration, abuse intake and hard billing limits are outside this pilot.
