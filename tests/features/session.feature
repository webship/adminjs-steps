@session
Feature: Signing in and out of the admin
  As a person who looks after the data of an app
  I want to sign in with my own account and out again
  So that only the accounts of the app change its records

  Scenario: An administrator signs in, sees the dashboard and signs out
    Given I log in as "administrator"
    Then I should be logged in as "administrator"
    And I should see "Library overview"
    When I log out
    Then I should not be logged in

  Scenario: An editor signs in
    Given I log in as "editor"
    Then I should be logged in as "editor"
    And I should not be logged in as "administrator"

  Scenario: A wrong password is refused
    When I try to log in as "administrator" with a wrong password
    Then the login should be refused with "Wrong email and/or password"
    And I should not be logged in

  Scenario: An unknown account is refused
    When I try to log in with the email "nobody@example.com" and the password "Not-the-password-1"
    Then the login should be refused with "Wrong email and/or password"

  Scenario: The sidebar leads to the lists
    Given I am logged in as "editor"
    When I open "Authors" from the sidebar
    Then the list should count 4 records
    When I open "Categories" from the sidebar
    Then the list should have a row with:
      | Name | Science |
