# Known issues

Bugs and limitations that are known but not fixed. Each item names the task in which it was found.

| ID | Description | Severity | Found in | Status |
| --- | --- | --- | --- | --- |
| KI-api-foundation-1 | A JSON body that is valid but not an object or array (`"hello"`, `123`) answers 400 `Request body is not valid JSON`, which misnames the cause (`express.json` strict mode); the error format is respected | low | api-foundation | open |
