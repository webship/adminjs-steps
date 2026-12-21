@records
Feature: Create, edit, show and delete a record
  As an administrator
  I want to keep the records of the app up to date
  So that what the app shows is right

  Background:
    Given I am logged in as "administrator"
    And there is no "Books" record "Webship Test Book"
    And there is no "Books" record "Webship Test Book Renamed"

  Scenario: Create a record with its references, edit it, then delete it
    When I open the new "Books" form
    And I enter "Webship Test Book" in the "Title" field
    And I choose "Basil Fernwood" in the "Author" field
    And I choose "Science" in the "Category" field
    And I choose "Draft" in the "Status" field
    And I enter "150" in the "Pages" field
    And I enter "A book the suite makes and deletes." in the "Summary" field
    Then the "Author" field should hold "Basil Fernwood"
    When I save the record
    Then I should see the success notice "Successfully created a new record"
    When I search the list for "Webship Test Book"
    Then the list should have a row with:
      | Title  | Webship Test Book |
      | Author | Basil Fernwood    |
      | Status | Draft             |
    When I open the row "Webship Test Book"
    Then the record should show "Science" as the "Category"
    And the record should show "150" as the "Pages"
    When I run the "Edit" action
    Then the "Title" field should hold "Webship Test Book"
    And the "Status" field should hold "Draft"
    When I enter "Webship Test Book Renamed" in the "Title" field
    And I choose "Ada Brightwater" in the "Author" field
    And I save the record
    Then I should see the success notice "Successfully updated given record"
    When I search the list for "Webship Test Book Renamed"
    And I open the row "Webship Test Book Renamed"
    Then the record should show "Webship Test Book Renamed" as the "Title"
    And the record should show "Ada Brightwater" as the "Author"
    When I run the "Delete" action
    Then the admin should ask "Do you really want to remove this item?"
    When I confirm the action
    Then I should see the success notice "Successfully deleted given record"
    And the list should not have a row with:
      | Title | Webship Test Book Renamed |

  Scenario: The form refuses a record it cannot keep
    When I open the new "Books" form
    And I enter "Salt and Iron" in the "Title" field
    And I enter "0" in the "Pages" field
    And I save the record
    Then I should see the error notice "There are validation errors"
    And the "Title" field should show the error "Another record already has this title."
    And the "Author" field should show the error "Author is required."
    And the "Status" field should show the error "Status is required."
    And the "Pages" field should show the error "Pages must be 1 or more."
    And the "Summary" field should not show an error
    When I enter "Webship Test Book" in the "Title" field
    And I choose "Clara Stonebridge" in the "Author" field
    And I choose "Draft" in the "Status" field
    And I enter "12" in the "Pages" field
    And I save the record
    Then I should see the notice "Successfully created a new record"
    When I search the list for "Webship Test Book"
    And I choose the "Delete" action of the row "Webship Test Book"
    And I confirm the action
    Then I should see the notice "Successfully deleted given record"

  Scenario: Cancel a deletion
    When I open the "Books" list
    And I open the row "Small Stars"
    And I run the "Delete" action
    And I cancel the action
    Then the record should show "Small Stars" as the "Title"
    When I open the "Books" list
    Then the list should count 12 records
