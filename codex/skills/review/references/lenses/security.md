# Lens: security

Can someone who shouldn't, reach data or actions through this change? Review only. Only code that ships counts; tests, fixtures and dev scripts don't.

Use the repository's defensive checks or an authorized Codex security tool when available. Verify reported findings against source and state. Record the source path and proposed remediation without constructing exploits.

## Look for, in the changed code

1. **Access:** every new or changed route, action, query and job. Who can call it? Is there a check that the caller is signed in **and** owns or may touch this record (not just "is signed in")? Check every path, not only the one the UI uses.
2. **Untrusted input into something dangerous:** SQL or NoSQL queries, shell commands, file paths, HTML (XSS), URLs fetched by the server (SSRF), templates, `eval`, deserialization, redirects. Follow the input to the sink; name each hop with file:line.
3. **Secrets and personal data:** keys or tokens in code, logs, URLs, client-side bundles, error messages or screenshots; personal data logged or sent to third parties.
4. **AI features:** user or web content passed into a model prompt that can then take actions (prompt injection); model output used as code, SQL, HTML or a command without checks; tool calls with more access than the feature needs.
5. **Money and limits:** anything that spends (paid APIs, emails, jobs) with no cap per user or per request.
6. **Dependencies:** new packages: real, maintained, the expected name (not a lookalike), and not pulling in install scripts you can't explain. Run the repo's audit command if it has one.
7. **Config:** permissive CORS, disabled CSRF, debug modes, open storage buckets, security headers removed.

## The bar

A finding needs three things, each with file:line: an **untrusted source**, a **dangerous action**, and **no defense** between them that you found and read. Without all three it is at most 4. Do not report rate limiting, denial of service or "best practice" without a concrete path.

Score with the scoring guide's security rule. Any confirmed finding sets the review to High tier.
