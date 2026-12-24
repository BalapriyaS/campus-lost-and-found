# Campus Lost and Found
### A Centralized Web Platform for Lost Item Reporting, Discovery and Recovery

---

## Overview

**Campus Lost and Found** is a web-based application designed to streamline the process of reporting, locating and recovering misplaced belongings within college campuses.

Traditional lost-and-found processes rely on physical notice boards and messaging groups, making it difficult to track reports, identify matching items and verify ownership.

This application introduces a centralized digital platform where students can report lost or found belongings, search existing reports, discover potential matches and submit ownership claims through a verification process.

## Problem Statement

The absence of a centralized lost-and-found system creates challenges in identifying misplaced belongings, connecting finders with owners and preventing false ownership claims.

Campus Lost and Found addresses these challenges through structured item reporting, searchable listings and claim-based ownership verification.

## Key Features

- **User Authentication:** Student registration and login using email and password.
- **Lost and Found Reporting:** Submit item details, categories, descriptions, campus locations, dates and photos.
- **Item Discovery:** Browse and search reported items using keywords and filters.
- **Potential Match Suggestions:** Compare item categories, locations, dates and keywords to identify possible matches.
- **Ownership Verification:** Submit claims using hidden identifying details for review.
- **Notifications:** Receive updates regarding potential matches and claim activities.
- **Administrative Management:** Manage item posts, users and pending claims through administrative features.
- **Privacy Protection:** Restrict access to personal contact information until claims are approved.

## Application Workflow

```text
Student Registration / Login
          |
          v
    Item Reporting
          |
          v
   Browse & Search
          |
          v
  Potential Match Suggestions
          |
          v
    Submit Ownership Claim
          |
          v
   Finder / Admin Review
          |
     +----+----+
     |         |
  Approved   Rejected
     |
     v
  Item Handover
     |
     v
  Mark as Returned
```

## User Roles

| Role | Access and Responsibilities |
|---|---|
| Student | Register, sign in, report items, search listings, submit claims and track claim status. |
| Finder | Review and approve or reject claims associated with reported items. |
| Administrator | Manage users, item listings and ownership claims. |

## Technology Stack

| Component | Technologies |
|---|---|
| Frontend | React.js, TypeScript |
| Styling | Tailwind CSS |
| Build Tool | Vite |
| Backend | Node.js, TypeScript |
| Communication | REST API |
| Data Storage | File-based server storage |
| Password Hashing | bcryptjs |
| Authentication | JSON Web Tokens (JWT) |
| Development Environment | Visual Studio Code |
| Version Control | Git, GitHub |

## System Architecture

The application follows a client-server architecture.

**Frontend Layer**
- React-based interface.
- TypeScript for structured development.
- User interactions for reporting, searching and claiming items.

**Backend Layer**
- Node.js server.
- REST API request handling.
- Authentication and role-based access checks.
- Ownership claim processing.

**Data Layer**
- File-based storage on the server.
- Application data retrieval and updates.

## Security and Privacy

- Passwords are stored in hashed form using bcryptjs.
- JWT-based authentication manages user login sessions.
- Administrative functionality is restricted to authorized users.
- Personal email addresses and phone numbers remain hidden until claim approval.
- Ownership verification helps reduce unauthorized item collection.

## Testing

The following functional scenarios are considered for validation:

| Test Scenario | Expected Outcome |
|---|---|
| Student registration and login | Account creation and successful authentication |
| Item reporting | Reported item appears in Browse |
| Search and filtering | Relevant item listings are displayed |
| Ownership claim submission | Claim receives Pending status |
| Claim approval or rejection | Claim status is updated |
| Unauthorized admin access | Access is denied |
| Item return | Item status changes to Returned |

## Project Limitations

- File-based storage is suitable for demonstration but may not provide permanent persistence after redeployment.
- Physical item collection and handover are coordinated by students.
- Potential item matches require manual verification.

## Future Scope

- Integration with a permanent cloud database.
- Automated email and SMS notifications.
- College email or register number verification.
- AI-based image similarity and item matching.
- Dedicated mobile application.
- Enhanced real-time notification capabilities.

## Project Impact

Campus Lost and Found aims to improve campus resource management by simplifying the recovery of misplaced belongings.

By bringing reporting, discovery and ownership verification into one platform, the application provides a more organized alternative to traditional manual lost-and-found processes.
