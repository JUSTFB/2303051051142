# Notification System Design

Stage 2: Database Design

For the database, I chose PostgreSQL. Since notifications have a fixed structure with clear relationships (like tying a notification to a specific user), a relational database makes sense. It also handles complex queries well and ensures data integrity.

Database Schema

Table: users
Column | Data Type | Details
id | UUID | Primary Key
name | VARCHAR(100) | 
email | VARCHAR(255) | 
role | VARCHAR(50) | 

Table: notifications
Column | Data Type | Details
id | UUID | Primary Key
user_id | UUID | Foreign Key (references users.id)
type | VARCHAR(50) | e.g., placement, result, event
title | VARCHAR(255) | 
message | TEXT | 
is_read | BOOLEAN | Default FALSE
created_at | TIMESTAMP | Default CURRENT_TIMESTAMP

Scalability Challenges and Solutions
As the system grows, the notifications table will get huge, slowing down read and write operations. To solve this, we can use database partitioning, splitting the table by date so older notifications are stored separately. We could also set up read replicas to handle the heavy read traffic from students checking their notifications, taking the load off the main primary database.

SQL Queries

Create table:
CREATE TABLE notifications (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id),
    type VARCHAR(50),
    title VARCHAR(255),
    message TEXT,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

Insert:
INSERT INTO notifications (id, user_id, type, title, message, is_read, created_at)
VALUES ('uuid-1', 'user-uuid', 'placement', 'Interview Scheduled', 'Your interview is tomorrow.', FALSE, NOW());

Update:
UPDATE notifications SET is_read = TRUE WHERE id = 'uuid-1';

Delete:
DELETE FROM notifications WHERE id = 'uuid-1';

Fetch notifications:
SELECT * FROM notifications WHERE user_id = 'user-uuid';

Fetch unread notifications:
SELECT * FROM notifications WHERE user_id = 'user-uuid' AND is_read = FALSE;

Filter by type:
SELECT * FROM notifications WHERE user_id = 'user-uuid' AND type = 'event';

Indexes
Indexes are needed because searching through millions of rows row-by-row (a full table scan) is too slow. By adding indexes on columns we frequently search by, like user_id and is_read, the database can find the relevant rows almost instantly.

Stage 3: Query Optimization

To make querying faster, I recommend using a composite B-tree index on (user_id, is_read, type, created_at). This strategy improves performance because the database can quickly locate a specific student's unread notifications of a certain type, and it can also read the index in sorted order instead of sorting the actual rows.

Optimized SQL Query
SELECT id, title, message, created_at 
FROM notifications 
WHERE user_id = 'user-uuid' 
  AND is_read = FALSE 
  AND type = 'placement'
ORDER BY created_at DESC;

Query Optimization Techniques
By selecting only the specific columns needed (id, title, message, created_at) instead of using SELECT *, we reduce the amount of data transferred over the network. The chosen composite index perfectly matches the WHERE and ORDER BY clauses. The database filters down to the exact rows using the index and already has them sorted by created_at, meaning it doesn't have to perform an expensive sort operation in memory. This makes execution highly efficient even with massive amounts of data.

Stage 4: Optimized Retrieval System

To retrieve notifications efficiently without hammering the database, we can use a combination of caching, pagination, and real-time delivery.

Caching
I recommend using Redis to cache the most recent notifications for active users. When a user requests their notifications, the system checks Redis first. If the data is there, it returns it instantly. Cache invalidation is critical here. When a new notification is created or a user marks one as read, the system must immediately delete or update that user's cache in Redis so they don't see stale data.

Pagination
Sending thousands of notifications at once will crash the app and waste bandwidth. Pagination fixes this by sending a small chunk of data at a time.

API Example:
GET /api/notifications?page=1&limit=20

Lazy Loading
Lazy loading means we only load more notifications when the user actually scrolls down to the bottom of the list on the frontend. It should be used to save memory on the client side and reduce unnecessary API calls for users who only look at their first few notifications.

Polling vs WebSockets
Polling involves the client constantly asking the server if there are new notifications every few seconds. This wastes a lot of resources. WebSockets are preferred because they create a persistent connection, allowing the server to push notifications to the client the exact moment they happen. 

Trade-offs: WebSockets provide true real-time updates and use less bandwidth over time compared to polling, but they are more complex to implement and harder to scale, as the server has to keep millions of connections open in memory. They can also be less reliable if the connection drops, requiring reconnection logic.

Stage 5: Bulk Notifications

Sending bulk notifications synchronously is a bad idea. If an admin sends a message to 10,000 students, doing it synchronously would block the server thread for minutes, causing the request to time out and potentially crashing the system.

Asynchronous Architecture
To fix this, we can use a message queue like RabbitMQ or Kafka. 

Flow:
When an admin creates a bulk notification, the server acts as a producer and simply pushes a single "send bulk" job to the queue, returning a success message to the admin instantly. Then, consumer worker services running in the background pick up the job, fetch the list of target users, and process sending the notifications one by one or in small batches.

If a notification fails to send (like if an external email service is down), the consumer will automatically retry. If it keeps failing after several attempts, it gets moved to a Dead Letter Queue (DLQ). The DLQ stores failed messages so developers can inspect and fix the issue later without losing any data.

Pseudocode:

function sendBulkNotification(request):
  jobData = { type: request.type, message: request.message, target: request.audience }
  messageQueue.publish('bulk_notifications_queue', jobData)
  return "Notification job started"

function consumerWorker():
  while listening on 'bulk_notifications_queue':
    job = getNextJob()
    try:
      users = db.getUsers(job.target)
      for user in users:
        db.insertNotification(user.id, job.message)
        websocket.push(user.id, job.message)
    except Error:
      if job.retries < 3:
        job.retries += 1
        messageQueue.requeue(job)
      else:
        messageQueue.moveToDLQ(job)

This architecture drastically improves scalability because we can just spin up more consumer workers to process the queue faster when load is high. It improves reliability because no data is lost if a worker crashes; the job remains in the queue for another worker to pick up.

Stage 6: Notification Ranking Logic

To fetch the data securely, the client must include the JWT Bearer token in the Authorization header when making a request to the protected evaluation API. 

Headers:
Authorization: Bearer <token_string>

Once the notifications are fetched, they need to be sorted. The priority rules are:
1. placement (highest priority)
2. result (second priority)
3. event (third priority)
Within each type, newer notifications should appear first.

Algorithm:
We can assign a numerical weight to each type (placement=1, result=2, event=3). We sort the array first by this weight in ascending order. If two notifications have the same weight, we compare their created_at timestamps and sort them in descending order (newest first). After sorting, we simply slice the array to return only the top 10.

Time Complexity:
Sorting takes O(N log N) where N is the total number of notifications retrieved. Slicing takes O(1). So the overall time complexity is O(N log N).

API Response Format:

{
  "success": true,
  "data": [
    {
      "id": "123",
      "type": "placement",
      "title": "Google Interview",
      "created_at": "2023-10-25T10:00:00Z"
    }
  ]
}

Note: As required by the assessment, screenshots of the successful execution showing this ranking logic working with the provided API should be included in the final project submission.
