# DCE Idea School · Move Hub design review

[Survey results and live view](#survey-results-and-live-view) · [Motion previews](#motion-previews) · [Public pages](#public-pages) · [Coordinator workspace](#coordinator-workspace) · [Phone layouts](#phone-layouts)

The project and survey previews below and the home screenshots show this release. Other examples illustrate earlier versions. Scrolling is shown in a single image. Animations are paused at their end state. Dates, records, survey answers and uploaded files are examples from a temporary database.

For feedback, use the screen number and the change you picture. For example, "01. Shorten the photo banner so I can see the first update without scrolling."

## Projects and survey tools

Each board can share its task titles and statuses, its gallery, both or neither. Compare the private editor with what visitors see.

![Private board editor](ui/board.png)
![Shared project](ui/published-board.png)

Choose a question icon and optionally require a four-digit code at submission.

![Survey editor and icon search](ui/icons.png)

| Scale | Multiple choice |
| --- | --- |
| ![Scale](ui/scale.png) | ![Multiple choice](ui/multiple.png) |
| Ranking | Grid with submission code |
| ![Ranking](ui/ranking.png) | ![Grid](ui/matrix.png) |

## Motion previews

Expand a preview to play the loop. The recordings use sample data. The app pauses the slideshow and skips transitions when you turn on reduced motion.

<details>
<summary>Survey navigation · Next, select an answer, then Back</summary>

![A written answer stays in place when the student returns to the first question.](ui/survey-motion.gif)

</details>

<details>
<summary>Homepage · Three-photo crossfade</summary>

The preview shortens the time between fades. On the site, a new photo appears every six seconds.

![The photos change behind the centered headline and buttons.](ui/hero-motion.gif)

</details>

## Public pages

The slideshow changes every six seconds. Use Play or Pause in the lower corner to control it. When you land here, which should stand out first, move news or the invitation to participate?

### 01 · Home

`/` · Home with a sample coordinator post.

![Home](ui/home.png)

### 02 · Updates

Only coordinator-published posts now appear. The older screenshot includes two retired examples.

![Updates](ui/updates.png)

### 03 · Published article

The article ends with a link to the permanent feedback form.

![Published article](ui/article.png)

### 04 · Student surveys

A published survey appears alongside the permanent feedback option.

![Student surveys](ui/surveys.png)

### 05 · Always-open feedback

The short form asks for one written response.

![Always-open feedback](ui/feedback.png)

### 06 · Custom survey

The first question shows a section name and progress.

![Custom survey](ui/survey.png)

### 07 · Single-choice question

Students can go back and change their answers before submitting.

![Single-choice question](ui/choice.png)

### 08 · Submission confirmation

Both student forms use this confirmation screen.

![Submission confirmation](ui/thanks.png)

## Coordinator workspace

The six sections share the same /admin route. As you scan the lists, consider what you would want visible during a meeting and what could wait until you open an item.

### 09 · Coordinator sign-in

![Password sign-in](ui/login.png)

### 10 · Projects

The default workspace after sign-in.

![Projects](ui/projects-list.png)

### 11 · Project editor

Review project details and next steps in one text field.

![Project editor](ui/projects-edit.png)

### 12 · Meetings

Search meeting titles and notes.

![Meetings](ui/meetings-list.png)

### 13 · Meeting preparation

The date is part of the title. The agenda and notes share a field.

![Meeting preparation](ui/meetings-edit.png)

### 14 · Files

Library labels appear below filenames.

![Files](ui/files-list.png)

### 15 · File upload

Assign a library name and select a local file.

![File upload](ui/files-edit.png)

### 16 · Updates

Compare a published article with a private draft.

![Updates](ui/updates-list.png)

### 17 · Update editor

The publication checkbox controls whether students can read this article.

![Update editor](ui/updates-edit.png)

### 18 · Surveys

The published page link opens the student view.

![Surveys](ui/surveys-list.png)

### 19 · Survey builder

Questions have editable section names, formats, order and required status.

![Survey builder](ui/surveys-edit.png)

### 20 · Responses

Survey answers, permanent feedback and an imported record appear together.

![Responses](ui/responses-list.png)

### 21 · CSV import

The first row supplies the questions for imported responses.

![CSV import](ui/responses-edit.png)

## Phone layouts

The same screens at 390 px wide. Check the order of the home page sections, the size of the writing areas and the compact coordinator sidebar.

| HOME | SURVEYS |
| --- | --- |
| ![Mobile home](ui/phone-home.png) | ![Mobile surveys](ui/phone-surveys.png) |

| SURVEY | FEEDBACK |
| --- | --- |
| ![Mobile survey](ui/phone-survey.png) | ![Mobile feedback](ui/phone-feedback.png) |

| PROJECTS | RESPONSES |
| --- | --- |
| ![Mobile projects](ui/phone-projects.png) | ![Mobile responses](ui/phone-responses.png) |



## Survey results and live view

### 22 · Charts

Choose **Review data** from Surveys or Responses. This example uses eight sample submissions.

![A bar chart showing the number and percentage of votes for each option](ui/charts.png)

### 23 · Response table and CSV export

Each row represents one submission. Export CSV includes all the written answers in the selected survey or import. Check for personal information before sharing the file.

![Private table with answers to both questions](ui/table.png)

### 24 · Live view

Open **Live view** on a published survey and pick a question from the menu. Mirror the presentation tab to the TV using AirPlay. The chart updates every two seconds. Written answers stay off the screen.

The QR code in this screenshot points to the local test server. Open the deployed site for a code students can scan.

![Live results with the student survey QR code](ui/live.png)

| Review on a phone | Live view on a phone |
| --- | --- |
| ![Survey results](ui/phone-charts.png) | ![Chart and QR code](ui/phone-live.png) |
