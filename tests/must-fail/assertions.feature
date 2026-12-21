@must-fail
Feature: Assertions that must fail
  Each scenario asserts what the test app is not, at its last step. tests/check-must-fail.js runs them and checks that
  each one fails with the message of its description, a hint and the page, so that a step that would pass anywhere is
  caught. They only read the app; nothing they try is saved.

  Scenario: An account is not another
    Fails with: No session is open as "administrator".
    Given I am logged in as "editor"
    Then I should be logged in as "administrator"

  Scenario: A signed-in account is not a visitor
    Fails with: A session is open, and it should not be.
    Given I am logged in as "editor"
    Then I should not be logged in

  Scenario: A visitor is not signed in
    Fails with: No session is open.
    When I try to log in as "editor" with a wrong password
    Then I should be logged in

  Scenario: An account that is not in the users registry
    Fails with: There is no account "manager" in worldParameters.users.
    Given I log in as "manager"

  Scenario: A wrong password is not refused with another message
    Fails with: The sign-in page does not say "Account disabled".
    When I try to log in as "editor" with a wrong password
    Then the login should be refused with "Account disabled"

  Scenario: A right password is not refused
    Fails with: The sign-in was not refused: the session of "editor@example.com" is open.
    Given I log in as "editor"
    Then the login should be refused with "Wrong email and/or password"

  Scenario: A visitor has no account menu
    Fails with: There is no account menu to sign out from: nobody is signed in on this page.
    When I try to log in as "editor" with a wrong password
    And I log out

  Scenario: The dashboard has no card that is not there
    Fails with: The page shows no card "Orders".
    Given I am logged in as "editor"
    When I open the dashboard
    Then the "Orders" card should show "1"

  Scenario: A card does not show another count
    Fails with: The "Books" card does not show "99".
    Given I am logged in as "editor"
    When I open the dashboard
    Then the "Books" card should show "99"

  Scenario: A card does show its count
    Fails with: The "Books" card shows "12".
    Given I am logged in as "editor"
    When I open the dashboard
    Then the "Books" card should not show "12"

  Scenario: The admin has no resource that is not there
    Fails with: The admin has no resource "Orders".
    Given I am logged in as "editor"
    When I open the "Orders" list

  Scenario: The sidebar has no link that is not there
    Fails with: The sidebar has no link "Orders".
    Given I am logged in as "editor"
    When I open "Orders" from the sidebar

  Scenario: No notice shows without an action
    Fails with: No notice "Successfully created a new record" shows.
    Given I am logged in as "editor"
    When I open the "Books" list
    Then I should see the notice "Successfully created a new record"

  Scenario: A notice that does not show cannot be closed
    Fails with: No notice "The book was published." shows to close.
    Given I am logged in as "editor"
    When I open the "Books" list
    And I close the notice "The book was published."

  Scenario: Nothing to confirm without an action
    Fails with: There is nothing to confirm: no confirmation shows.
    Given I am logged in as "editor"
    When I open the "Books" list
    And I confirm the action

  Scenario: The admin asks nothing without an action
    Fails with: The admin asks nothing: no confirmation shows.
    Given I am logged in as "editor"
    When I open the "Books" list
    Then the admin should ask "Do you really want to remove this item?"

  Scenario: The confirmation asks its own question
    Fails with: The confirmation does not ask "Publish this book?".
    Given I am logged in as "administrator"
    When I open the "Books" list
    And I open the row "Small Stars"
    And I run the "Delete" action
    Then the admin should ask "Publish this book?"

  Scenario: The list does not count another number
    Fails with: The list does not count 99 records.
    Given I am logged in as "editor"
    When I open the "Books" list
    Then the list should count 99 records

  Scenario: The page does not show another number of rows
    Fails with: The page of the list does not show 12 rows.
    Given I am logged in as "editor"
    When I open the "Books" list
    Then the list should show 12 rows

  Scenario: The list has no row that is not there
    Fails with: The list has no such row.
    Given I am logged in as "editor"
    When I open the "Books" list
    Then the list should have a row with:
      | Title  | Salt and Iron |
      | Status | Published     |

  Scenario: The list has a row it should not have
    Fails with: The list has a row it should not have.
    Given I am logged in as "editor"
    When I open the "Books" list
    Then the list should not have a row with:
      | Title | Small Stars |

  Scenario: The list is not sorted by another column
    Fails with: The list is not sorted by "Title" ascending.
    Given I am logged in as "editor"
    When I open the "Books" list
    Then the list should be sorted by "Title" ascending

  Scenario: The list has no column that is not there
    Fails with: The list has no column "Price" to sort by.
    Given I am logged in as "editor"
    When I open the "Books" list
    And I sort the list by "Price"

  Scenario: The list has no page that is not there
    Fails with: The list has no page 5.
    Given I am logged in as "editor"
    When I open the "Books" list
    And I go to page 5 of the list

  Scenario: The list offers no filter that is not there
    Fails with: There is no field "Price" among the filters.
    Given I am logged in as "editor"
    When I open the "Books" list
    And I filter the list by "Price" with "10"

  Scenario: A list filter offers no option that is not there
    Fails with: "Status" offered no option "Archived".
    Given I am logged in as "editor"
    When I open the "Books" list
    And I filter the list by "Status" with "Archived"

  Scenario: The list has no row of that name
    Fails with: The list has no row "No Such Book".
    Given I am logged in as "editor"
    When I open the "Books" list
    And I open the row "No Such Book"

  Scenario: A row offers no action the account may not run
    Fails with: The row "Salt and Iron" offers no action "Delete".
    Given I am logged in as "editor"
    When I open the "Books" list
    And I choose the "Delete" action of the row "Salt and Iron"

  Scenario: Nothing is selected without a selection
    Fails with: The selection does not count 2 rows.
    Given I am logged in as "editor"
    When I open the "Books" list
    Then the selection should count 2 rows

  Scenario: The editor is given no check boxes to select rows
    Fails with: The list offers no check boxes to select rows.
    Given I am logged in as "editor"
    When I open the "Books" list
    And I select the row "Salt and Iron"

  Scenario: Nothing to delete without a selection
    Fails with: No row is selected to delete.
    Given I am logged in as "administrator"
    When I open the "Books" list
    And I delete the selected rows

  Scenario: The form has no field that is not there
    Fails with: There is no field "Price" in the form.
    Given I am logged in as "editor"
    When I open the new "Books" form
    And I enter "10" in the "Price" field

  Scenario: A list field is not typed into
    Fails with: The field "Author" is a list to pick from, not a text box.
    Given I am logged in as "editor"
    When I open the new "Books" form
    And I enter "Basil Fernwood" in the "Author" field

  Scenario: A text field is not picked from
    Fails with: The field "Title" is not a list to pick from.
    Given I am logged in as "editor"
    When I open the new "Books" form
    And I choose "Salt and Iron" in the "Title" field

  Scenario: A reference picker offers no record that is not there
    Fails with: "Author" offered no option "Nobody Atall".
    Given I am logged in as "editor"
    When I open the new "Books" form
    And I choose "Nobody Atall" in the "Author" field

  Scenario: A field does not hold another value
    Fails with: The field "Title" does not hold "Small Stars".
    Given I am logged in as "editor"
    When I open the new "Books" form
    And I enter "Salt and Iron" in the "Title" field
    Then the "Title" field should hold "Small Stars"

  Scenario: A field shows no error before the form is saved
    Fails with: The field "Title" does not show the error "Another record already has this title.".
    Given I am logged in as "editor"
    When I open the new "Books" form
    Then the "Title" field should show the error "Another record already has this title."

  Scenario: The browser keeps back a form with an empty required field
    Fails with: The admin said nothing after "Save".
    Given I am logged in as "editor"
    When I open the new "Books" form
    And I save the record

  Scenario: The record does not show another value
    Fails with: The record does not show "Published" as the "Status".
    Given I am logged in as "editor"
    When I open the "Books" list
    And I open the row "Salt and Iron"
    Then the record should show "Published" as the "Status"

  Scenario: The record page shows no field that is not there
    Fails with: The record page shows no field "Price".
    Given I am logged in as "editor"
    When I open the "Books" list
    And I open the row "Salt and Iron"
    Then the record should show "10" as the "Price"

  Scenario: The page offers no action the account may not run
    Fails with: The page offers no action "Publish".
    Given I am logged in as "editor"
    When I open the "Books" list
    And I open the row "Salt and Iron"
    And I run the "Publish" action

  Scenario: The page does not offer an action it should
    Fails with: The page offers no action "Delete".
    Given I am logged in as "editor"
    When I open the "Books" list
    And I open the row "Salt and Iron"
    Then the page should offer the "Delete" action

  Scenario: The page offers an action it should not
    Fails with: The page offers the action "Edit".
    Given I am logged in as "editor"
    When I open the "Books" list
    And I open the row "Salt and Iron"
    Then the page should not offer the "Edit" action

  Scenario: The editor may not remove records through the API
    Fails with: The admin refused POST
    Given I am logged in as "editor"
    And there is no "Books" record "Salt and Iron"
