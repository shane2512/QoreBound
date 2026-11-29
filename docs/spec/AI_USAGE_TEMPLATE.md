# AI_USAGE.md Template

Copy this file into the implementation repository as `AI_USAGE.md` and complete it honestly.

## AI tools used

List each tool, model or coding assistant used.

## What AI generated

Describe generated code, tests, documentation, UI copy or diagrams. Link to commits where practical.

## Human contribution

Describe the human decisions, security review, threat modeling, cryptographic API verification, test design and final edits.

## Verification process

For every AI-generated security-sensitive artifact, record:

- reviewer,
- review date,
- tests run,
- assumptions checked,
- changes made after review.

## AI safety boundaries

The AI agent was not allowed to:

- invent cryptographic primitives,
- choose security parameters without documentation,
- access private credentials,
- approve transactions outside policy,
- mark a test as passed without evidence.

## Reproducibility

Explain how another engineer can run the tests and reproduce the demonstrated behavior.
