# Measurement and study logic

## Product metrics

All event timestamps are Unix seconds. Use UTC for cohorts and calendar-day caps. The API records event name, internal user ID, time, optional record ID and numeric value. No prompt, answer text or file name goes to the event table. Feedback is explicitly submitted separately. No PostHog connection is active. Any future optional export needs separate consent and a field allowlist.

**Weekly Successful Learning Sessions** counts distinct user sessions starting in the last 168 hours with an answer_generated event followed within the same session by citation_clicked or answer_marked_helpful for the same answer ID. A gap over 30 minutes between events starts a new session. Repeated clicks count once. The grounded proxy is a completed answer with retrieved references. Human factual quality is a separate measure.

|Measure|Denominator and scope|
|---|---|
|Acquisition|signup_completed per UTC day. Visitor conversion awaits consented traffic data|
|Activity|Distinct actors over rolling 1, 7 or 30 days, excluding worker completion and failure, media accounting and generated study artifact events|
|Activation|Accounts ever receiving an answer with references divided by existing profiles. Mean time from profile creation to first such answer among activated users|
|Retention|Users with counted activity on UTC signup date + 1, 7 or 30 days divided by accounts whose corresponding full day has elapsed. Pooled cohort, no incomplete-day users|
|Upload, quiz and citation conversion|Distinct uploads, quizzes or grounded answers created in the selected window with a matching Ready, completion or click in that window divided by distinct creations|
|Helpfulness|Positive latest votes / distinct user-answer pairs voted on in the window. Repeated unchanged votes are ignored|
|Latency|Mean seconds from request start to completed answer with references, excluding failures|
|Questions per active|question_asked count / unique active users in selected window. Study requests share the daily allowance but use study_requested and are excluded from this count|
|Feature adoption|Current chart shows raw event counts. For unique adoption use distinct actors per feature / active users|
|Revenue and guardrails|No paid data. Future measures include net recurring revenue, compute per successful session, deletion failures, ungrounded rate and reported incorrect citations|

Read the funnel in order from signup_completed to workspace_created, file_upload_completed, source_ready, question_asked, answer_generated and citation_clicked. Counts are event volume. Deduplicate by user and require this order before treating those counts as user conversion. Other events include onboarding_completed, file_upload_started, file_processing_failed, media_seconds, answer_failed, ungrounded_answer, answer_marked_helpful, answer_marked_unhelpful, notes_generated, card_generated, quiz_requested, quiz_generated, quiz_completed, flashcard_reviewed, topics_reviewed, study_plan_created, study_task_completed, workspace_shared and feedback_submitted.

## Exam assumptions

Syllabus suggestions split on lines, commas and semicolons. Correct them before planning. A topic is available if its phrase occurs in at least one non-paper, non-syllabus source. Availability measures resource coverage only. Paper frequency is the number of distinct matching papers divided by the number of ready papers. Deduplicate identical lines within a paper. Sum explicit integers preceding marks or pts. No inferred marks. Overlapping chunks and OCR can distort line counts. Check the linked passage.

A quiz counts toward a topic if its trimmed topic field equals the corrected topic ignoring case. Accuracy is correct answers divided by attempted questions. Priority is 45% historical frequency, 40% quiz error rate (0.5 when unattempted), and 15% lack of material. With no past papers frequency is treated as zero. It orders tasks with no claim of future probability.

Readiness uses accuracy, fraction of topics with at least one attempt and fraction of scheduled tasks completed. Default weights 40, 25 and 20 are normalized by their sum. Mock results are excluded until supported. Suppress the indicator below ten attempted questions, below half the topic list assessed, below three assessed topics or all if fewer, or without a schedule. No syllabus also suppresses the indicator. Scores depend on current retained attempts and plan. Deletion or regeneration changes the estimate.

Schedule from the student's local date using the submitted UTC offset, skipping today's block if its start has passed through the day before the exam. Allocate at most 45 minutes per block and include user breaks within the budget. Study each topic before cycling into practice then revision. At most three passes. Short windows may omit topics. Times are wall-clock entries, with no timezone conversion. Rebuild the schedule when travelling or crossing a daylight saving change. Readiness counts only quizzes with exact topic matches. Overall accuracy includes all graded quizzes. Again schedules a card in ten minutes. Hard adds a day, Good doubles and Easy quadruples a minimum one-day base, capped at 365 days.
