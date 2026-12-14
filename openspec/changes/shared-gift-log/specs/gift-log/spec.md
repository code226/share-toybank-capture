# Spec Delta

## Purpose

Provides one durable gift log that authorized volunteers can use across devices. The capability keeps shared entries consistent while allowing the kiosk app to operate through temporary network interruptions.

## ADDED Requirements

### Requirement: Shared gift entries
The system SHALL load gift entries from one persistent shared log so every authorized client can view the same entries and derive the existing daily totals and reports from them.

#### Scenario: Open the log while online
- **WHEN** an authorized client opens the log while connected
- **THEN** the client displays the current shared entries, including entries created on other devices

#### Scenario: Refresh a log that is already open
- **WHEN** another client adds or removes an entry while the log is open and connected
- **THEN** the open client refreshes its view and reflects the shared change without requiring a full page reload

### Requirement: Create shared entries
The system SHALL validate and persist each gift entry as an independent record with a stable unique identifier, date, time, description, quantity, age group, value bracket, estimated unit price, and optional thumbnail.

#### Scenario: Save an entry while online
- **WHEN** a volunteer confirms a valid gift entry while connected
- **THEN** the entry is persisted in the shared log and appears in every client's view

#### Scenario: Retry a create after an uncertain response
- **WHEN** a client retries a create request using the same entry identifier
- **THEN** the shared log contains at most one entry with that identifier

#### Scenario: Reject invalid entry data
- **WHEN** a create request contains a missing or invalid required field
- **THEN** the system rejects the request with an error and does not add a partial entry

### Requirement: Shared entry deletion
The system SHALL apply entry deletion and clear-day actions to the shared log, not only to the current browser.

#### Scenario: Delete one shared entry
- **WHEN** a volunteer deletes an entry from the log
- **THEN** the entry is removed from the shared log and disappears from other clients after their next refresh

#### Scenario: Clear a selected day
- **WHEN** a volunteer clears the selected day
- **THEN** all entries for that day in the shared log at the time the clear is applied are removed for every client

### Requirement: Offline entry queue
The system SHALL preserve locally queued entry changes during a network interruption and synchronize them when connectivity returns, while clearly distinguishing pending changes from confirmed shared data.

#### Scenario: Save a gift while offline
- **WHEN** a volunteer confirms a valid entry while the shared service is unreachable
- **THEN** the app stores the entry and its pending create operation locally, shows the entry as pending, and later retries synchronization when online

#### Scenario: Synchronize a pending entry
- **WHEN** connectivity returns and a pending create is accepted by the shared service
- **THEN** the app marks the entry as shared and reconciles its view with the canonical shared log

#### Scenario: Local storage cannot retain an offline change
- **WHEN** the shared service is unreachable and the app cannot persist a pending operation locally
- **THEN** the app reports that the entry was not saved instead of showing a success state

#### Scenario: Load the log while offline
- **WHEN** a client opens the log without network access
- **THEN** the app shows its last locally cached shared data, clearly identifies that it may be stale, and retains pending changes

### Requirement: Import device-local entries
The system SHALL let a volunteer explicitly import entries from the existing device-local log into the shared log without silently discarding local entries or creating duplicates on retry.

#### Scenario: Import existing local entries
- **WHEN** a volunteer confirms importing entries from the legacy local log
- **THEN** the app submits those entries to the shared log and reports which entries were imported or could not be imported

#### Scenario: Retry an import
- **WHEN** an import is retried after a network interruption
- **THEN** entries already accepted are not duplicated

### Requirement: Protect shared-log access
The app and its shared-log operations SHALL be available only through the deployment's configured access protection, and storage credentials SHALL remain server-side.

#### Scenario: Authorized volunteer accesses the log
- **WHEN** a volunteer passes the deployment's access control
- **THEN** the volunteer can use the app and its shared-log operations without a separate app account

#### Scenario: Unauthenticated request reaches the shared-log API
- **WHEN** a request does not pass the deployment's access control
- **THEN** the shared-log data and mutation operations are not available to that request
