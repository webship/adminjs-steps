@dashboard
Feature: The dashboard
  As an editor
  I want the home page of the admin to say what the data holds
  So that I see at a glance what needs work

  Scenario: The dashboard counts the records
    Given I am logged in as "editor"
    When I open the dashboard
    Then I should see "Welcome, Editor."
    And the "Books" card should show "12"
    And the "Published books" card should show "9"
    And the "Draft books" card should show "3"
    And the "Authors" card should show "4"
    And the "Categories" card should not show "0"

  Scenario: A card leads to its list
    Given I am logged in as "editor"
    When I open the dashboard
    And I click "Open draft books"
    Then the list should count 3 records
    And the list should have a row with:
      | Title  | Salt and Iron |
      | Status | Draft         |
