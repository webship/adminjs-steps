@lists
Feature: The list of a resource
  As an editor
  I want to search, filter, sort and page through a list
  So that I find the record I need

  Background:
    Given I am logged in as "editor"
    And I open the "Books" list

  Scenario: The list counts the records and shows them a page at a time
    Then the list should count 12 records
    And the list should show 10 rows
    When I go to page 2 of the list
    Then the list should show 2 rows
    And the list should have a row with:
      | Title | The Long Road South |

  Scenario: Search the list
    When I search the list for "tide"
    Then the list should count 1 record
    And the list should have a row with:
      | Title  | A Map of Tides  |
      | Author | Ada Brightwater |
      | Pages  | 220             |
    When I reset the filters
    Then the list should count 12 records

  Scenario: Filter by a list of values and by a reference
    When I filter the list by "Status" with "Draft"
    Then the list should count 3 records
    And the list should not have a row with:
      | Title | Small Stars |
    When I filter the list by "Author" with "Basil Fernwood"
    Then the list should count 1 record
    And the list should have a row with:
      | Title    | Salt and Iron |
      | Category | History       |
    When I reset the filters
    Then the list should count 12 records

  Scenario: Sort the list by a column
    When I sort the list by "Title"
    Then the list should be sorted by "Title" ascending
    And the list should have a row with:
      | Title | A Map of Tides |
    When I sort the list by "Pages" descending
    Then the list should be sorted by "Pages" descending
    When I sort the list by "Id" ascending
    Then the list should be sorted by "Id" ascending

  Scenario: Open a record from its row
    When I open the row "Salt and Iron"
    Then the record should show "Salt and Iron" as the "Title"
    And the record should show "Basil Fernwood" as the "Author"
    And the record should show "History" as the "Category"
    And the record should show "Draft" as the "Status"
    And the page should offer the "Edit" action
    And the page should not offer the "Delete" action
