# Board images (Unsplash)
- **BI-1** WHEN a beat or slide asks for an image THE SYSTEM SHALL search Unsplash through the backend (`/api/media?q=`), using only access keys from `UNSPLASH_ACCESS_KEYS` (comma separated, rotated round robin, cooldown on 403/429), and fall back to Wikimedia Commons when Unsplash has nothing or is unavailable.
- **BI-2** WHEN a photo is used THE SYSTEM SHALL hotlink the returned `urls.regular` (or a sized `urls.raw` with `w`, `fit`), call the photo's `links.download_location` once to register the use, and show "Photo by <name> on Unsplash" with links to the photographer and Unsplash using the `utm_source=explaingpt&utm_medium=referral` parameters, as the Unsplash API guidelines require.
- **BI-3** WHEN results come back THE SYSTEM SHALL prefer landscape photos, skip ones flagged as not safe, and choose the first result whose description or alt text shares a stem with the query.
- **BI-4** WHEN the same query is asked again within 24 hours THE SYSTEM SHALL serve it from cache (memory locally, DynamoDB in the cloud), because demo keys allow 50 requests per hour.
- **BI-5** WHEN the board shows an image slide THE SYSTEM SHALL draw the photo with a rounded frame, a caption and the attribution line, and an `image` visual beat SHALL show the photo large with the key points beside it.
- **BI-6** WHEN images are loaded into the board canvas THE SYSTEM SHALL load them with `crossOrigin = 'anonymous'` from the allowed hosts only (`images.unsplash.com`, `upload.wikimedia.org`).
- **SEC-601 (CWE-798)** WHEN keys are used THE SYSTEM SHALL keep them on the backend only; the browser never sees an Unsplash key.
- **SEC-602 (CWE-918)** WHEN URLs are returned THE SYSTEM SHALL accept only https URLs on the allowed hosts.
