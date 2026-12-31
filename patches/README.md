# Routing dependency compatibility

Expo Router 57 imports the CommonJS API of query-string 7. The patched
decode-uri-component 0.5.1 is ESM. The two-line query-string patch unwraps its
default export without changing query-string's parsing or serialization API.
`patch-package` applies it after `npm ci`; URL round-trip tests cover Cyrillic
and repeated parameters.

The overrides update vulnerable transitive glob, minimatch, uuid and URI
decoder packages. Expo CLI prebuild/export and the ngrok loader are verified
against those versions. Node 22.12 or newer is required for synchronous ESM
interoperability. Remove this compatibility patch after upgrading to a Router
release which no longer uses the old CommonJS decoder import.
