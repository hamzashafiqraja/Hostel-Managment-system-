# Database schema (MongoDB / Mongoose)

Models live in `backend/src/models`. All have `createdAt` / `updatedAt` (ActivityLog: `createdAt` only).

| Collection | Purpose | Key relations / indexes |
|---|---|---|
| User | all accounts; role `super_admin | owner | student | reception` | unique `email`; `hostel` (reception); `favorites[]`; `cnic` is `select:false` |
| Hostel | public profile, fees, facilities, verification state | `owner` (unique: one hostel per owner); text index on name/address/area; index on `isActive, verificationStatus, isDemo` |
| Room | room type, rent per bed, bathroom, AC, photos | `hostel`; unique `(hostel, roomNumber)` |
| Bed | one document per physical bed: `available | reserved | occupied | maintenance` | `room`, `hostel`, `currentBooking`; unique `(room,label)`; index `(hostel,status)` |
| Booking | application and state machine, status history | `student, hostel, room, bed`; **partial unique `bed` where `active:true`** and **partial unique `student` where `active:true`** |
| Resident | admission record, check-in/out, deposit settlement | `user, hostel, room, bed, booking`; partial unique `bed` where `status:"active"` |
| FeeInvoice | admission, monthly and custom invoices | unique `invoiceNo`; unique `(resident, period)` for monthly invoices |
| Payment | cash / bank / online payment records and verification | `invoice, hostel, student`; unique sparse `receiptNo`; only `verified` payments count |
| MessMenu | weekly menu | unique `(hostel, dayOfWeek)` |
| Complaint | complaints, maintenance requests, feedback with owner responses | `hostel, student` |
| Visitor | reception register | `hostel`; `cnic` is `select:false` |
| Review | ratings in 6 categories, owner response, reports | unique `(hostel, student)` |
| Notification | in-app notifications and email status | index `(user, read, createdAt)` |
| HostelFacility | admin-managed facility catalogue | unique `key` |
| Staff | reception staff linked to a hostel | unique `user` |
| Announcement | hostel and platform announcements, emergency flag, promotions | `hostel`, `scope` |
| VerificationDocument | private ownership/CNIC/licence documents | `hostel, owner`; never public |
| ActivityLog | audit trail | `actor`, `action`, `createdAt` |

Indexes are created automatically on server start (`mongoose.syncIndexes()`).

**Seeding:** `npm run seed` in `backend/`.
