@actions
Feature: The actions of a resource and deleting rows all at once
  As an administrator
  I want to run the actions of a resource and delete several records at once
  So that work on many records stays quick

  Background:
    Given I am logged in as "administrator"
    And there is no "Books" record "Webship Test Book"
    And there is no "Books" record "Webship Test Second Book"

  Scenario: Publish a draft with its confirmation, then take it back
    When I open the "Books" list
    And I open the row "Salt and Iron"
    Then the page should offer the "Publish" action
    And the page should not offer the "Unpublish" action
    When I run the "Publish" action
    Then the admin should ask "Publish this book? Readers will see it at once."
    When I confirm the action
    Then I should see the success notice "The book was published."
    And the record should show "Published" as the "Status"
    And the page should offer the "Unpublish" action
    When I close the notice "The book was published."
    Then I should not see the notice "The book was published."
    When I run the "Unpublish" action
    And I confirm the action
    Then I should see the success notice "The book is a draft again."
    And the record should show "Draft" as the "Status"

  Scenario: Cancel an action
    When I open the "Books" list
    And I choose the "Publish" action of the row "Winter Letters"
    Then the admin should ask "Publish this book?"
    When I cancel the action
    And I open the "Books" list
    Then the list should have a row with:
      | Title  | Winter Letters |
      | Status | Draft          |

  Scenario: Delete two records at once
    When I open the new "Books" form
    And I enter "Webship Test Book" in the "Title" field
    And I choose "Dmitri Holloway" in the "Author" field
    And I choose "Draft" in the "Status" field
    And I save the record
    And I open the new "Books" form
    And I enter "Webship Test Second Book" in the "Title" field
    And I choose "Dmitri Holloway" in the "Author" field
    And I choose "Published" in the "Status" field
    And I save the record
    And I open the "Books" list
    And I search the list for "Webship Test"
    Then the list should count 2 records
    When I select all the rows
    Then the selection should count 2 rows
    When I delete the selected rows
    Then I should see the success notice "Successfully removed 2 records"
    When I open the "Books" list
    Then the list should count 12 records

  Scenario: An editor is not offered the actions kept for the administrator
    Given I am logged in as "editor"
    When I open the "Books" list
    And I open the row "Winter Letters"
    Then the page should offer the "Edit" action
    And the page should not offer the "Publish" action
    And the page should not offer the "Delete" action
