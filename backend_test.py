#!/usr/bin/env python3
"""
Comprehensive Backend API Test Suite for Daily Progress Tracker
Tests all API endpoints including health check, user management, habit management, 
progress tracking, statistics, and AI motivational messages.
"""

import requests
import json
import uuid
from datetime import datetime, date, timedelta
from typing import Dict, Any, Optional
import sys
import os

# Get backend URL from environment
BACKEND_URL = "https://habit-buddy-396.preview.emergentagent.com/api"

class APITester:
    def __init__(self, base_url: str):
        self.base_url = base_url
        self.session = requests.Session()
        self.test_results = []
        self.test_data = {}  # Store created test data for cleanup and reference
        
    def log_test(self, test_name: str, success: bool, details: str = "", response_data: Any = None):
        """Log test results"""
        result = {
            "test": test_name,
            "success": success,
            "details": details,
            "response_data": response_data,
            "timestamp": datetime.now().isoformat()
        }
        self.test_results.append(result)
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status}: {test_name}")
        if details:
            print(f"   Details: {details}")
        if not success and response_data:
            print(f"   Response: {response_data}")
        print()

    def test_api_health(self):
        """Test GET /api/ endpoint"""
        try:
            response = self.session.get(f"{self.base_url}/")
            if response.status_code == 200:
                data = response.json()
                if "message" in data:
                    self.log_test("API Health Check", True, f"Status: {response.status_code}, Message: {data['message']}")
                    return True
                else:
                    self.log_test("API Health Check", False, "Response missing 'message' field", data)
                    return False
            else:
                self.log_test("API Health Check", False, f"Status: {response.status_code}", response.text)
                return False
        except Exception as e:
            self.log_test("API Health Check", False, f"Exception: {str(e)}")
            return False

    def test_create_user(self):
        """Test POST /api/users"""
        try:
            # Test data
            device_id = f"test_device_{uuid.uuid4().hex[:8]}"
            user_data = {
                "device_id": device_id,
                "timezone": "America/New_York",
                "language": "en",
                "theme": "dark"
            }
            
            response = self.session.post(f"{self.base_url}/users", json=user_data)
            
            if response.status_code == 200:
                data = response.json()
                if "id" in data and data["device_id"] == device_id:
                    self.test_data["user"] = data
                    self.log_test("Create User", True, f"Created user with ID: {data['id']}")
                    return True
                else:
                    self.log_test("Create User", False, "Response missing required fields", data)
                    return False
            else:
                self.log_test("Create User", False, f"Status: {response.status_code}", response.text)
                return False
        except Exception as e:
            self.log_test("Create User", False, f"Exception: {str(e)}")
            return False

    def test_get_user(self):
        """Test GET /api/users/{device_id}"""
        if "user" not in self.test_data:
            self.log_test("Get User", False, "No user created in previous test")
            return False
            
        try:
            device_id = self.test_data["user"]["device_id"]
            response = self.session.get(f"{self.base_url}/users/{device_id}")
            
            if response.status_code == 200:
                data = response.json()
                if data["device_id"] == device_id:
                    self.log_test("Get User", True, f"Retrieved user: {device_id}")
                    return True
                else:
                    self.log_test("Get User", False, "Device ID mismatch", data)
                    return False
            else:
                self.log_test("Get User", False, f"Status: {response.status_code}", response.text)
                return False
        except Exception as e:
            self.log_test("Get User", False, f"Exception: {str(e)}")
            return False

    def test_update_user(self):
        """Test PUT /api/users/{device_id}"""
        if "user" not in self.test_data:
            self.log_test("Update User", False, "No user created in previous test")
            return False
            
        try:
            device_id = self.test_data["user"]["device_id"]
            update_data = {
                "timezone": "Europe/London",
                "theme": "light",
                "premium": True
            }
            
            response = self.session.put(f"{self.base_url}/users/{device_id}", json=update_data)
            
            if response.status_code == 200:
                data = response.json()
                if data["timezone"] == "Europe/London" and data["theme"] == "light":
                    self.log_test("Update User", True, "User preferences updated successfully")
                    return True
                else:
                    self.log_test("Update User", False, "Update not reflected in response", data)
                    return False
            else:
                self.log_test("Update User", False, f"Status: {response.status_code}", response.text)
                return False
        except Exception as e:
            self.log_test("Update User", False, f"Exception: {str(e)}")
            return False

    def test_create_habit(self):
        """Test POST /api/habits"""
        if "user" not in self.test_data:
            self.log_test("Create Habit", False, "No user created in previous test")
            return False
            
        try:
            habit_data = {
                "user_id": self.test_data["user"]["id"],
                "title": "Morning Exercise",
                "description": "30 minutes of cardio workout",
                "icon": "fitness",
                "color": "#FF6B6B",
                "reminder_time": "07:00",
                "reminder_enabled": True,
                "target_frequency": 1
            }
            
            response = self.session.post(f"{self.base_url}/habits", json=habit_data)
            
            if response.status_code == 200:
                data = response.json()
                if "id" in data and data["title"] == "Morning Exercise":
                    self.test_data["habit"] = data
                    self.log_test("Create Habit", True, f"Created habit: {data['title']}")
                    return True
                else:
                    self.log_test("Create Habit", False, "Response missing required fields", data)
                    return False
            else:
                self.log_test("Create Habit", False, f"Status: {response.status_code}", response.text)
                return False
        except Exception as e:
            self.log_test("Create Habit", False, f"Exception: {str(e)}")
            return False

    def test_get_user_habits(self):
        """Test GET /api/habits/{user_id}"""
        if "user" not in self.test_data:
            self.log_test("Get User Habits", False, "No user created in previous test")
            return False
            
        try:
            user_id = self.test_data["user"]["id"]
            response = self.session.get(f"{self.base_url}/habits/{user_id}")
            
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list):
                    self.log_test("Get User Habits", True, f"Retrieved {len(data)} habits")
                    return True
                else:
                    self.log_test("Get User Habits", False, "Response is not a list", data)
                    return False
            else:
                self.log_test("Get User Habits", False, f"Status: {response.status_code}", response.text)
                return False
        except Exception as e:
            self.log_test("Get User Habits", False, f"Exception: {str(e)}")
            return False

    def test_update_habit(self):
        """Test PUT /api/habits/{habit_id}"""
        if "habit" not in self.test_data:
            self.log_test("Update Habit", False, "No habit created in previous test")
            return False
            
        try:
            habit_id = self.test_data["habit"]["id"]
            update_data = {
                "title": "Morning Workout Updated",
                "description": "45 minutes of strength training",
                "target_frequency": 2
            }
            
            response = self.session.put(f"{self.base_url}/habits/{habit_id}", json=update_data)
            
            if response.status_code == 200:
                data = response.json()
                if data["title"] == "Morning Workout Updated":
                    self.log_test("Update Habit", True, "Habit updated successfully")
                    return True
                else:
                    self.log_test("Update Habit", False, "Update not reflected in response", data)
                    return False
            else:
                self.log_test("Update Habit", False, f"Status: {response.status_code}", response.text)
                return False
        except Exception as e:
            self.log_test("Update Habit", False, f"Exception: {str(e)}")
            return False

    def test_delete_habit(self):
        """Test DELETE /api/habits/{habit_id} (soft delete)"""
        if "habit" not in self.test_data:
            self.log_test("Delete Habit", False, "No habit created in previous test")
            return False
            
        try:
            habit_id = self.test_data["habit"]["id"]
            response = self.session.delete(f"{self.base_url}/habits/{habit_id}")
            
            if response.status_code == 200:
                data = response.json()
                if "message" in data:
                    self.log_test("Delete Habit", True, "Habit soft deleted successfully")
                    return True
                else:
                    self.log_test("Delete Habit", False, "Response missing success message", data)
                    return False
            else:
                self.log_test("Delete Habit", False, f"Status: {response.status_code}", response.text)
                return False
        except Exception as e:
            self.log_test("Delete Habit", False, f"Exception: {str(e)}")
            return False

    def test_create_progress(self):
        """Test POST /api/progress"""
        if "user" not in self.test_data or "habit" not in self.test_data:
            self.log_test("Create Progress", False, "Missing user or habit from previous tests")
            return False
            
        try:
            progress_data = {
                "user_id": self.test_data["user"]["id"],
                "habit_id": self.test_data["habit"]["id"],
                "date": date.today().isoformat(),
                "completed": True,
                "completion_count": 1
            }
            
            response = self.session.post(f"{self.base_url}/progress", json=progress_data)
            
            if response.status_code == 200:
                data = response.json()
                if "id" in data and data["completed"] == True:
                    self.test_data["progress"] = data
                    self.log_test("Create Progress", True, f"Created progress record for {data['date']}")
                    return True
                else:
                    self.log_test("Create Progress", False, "Response missing required fields", data)
                    return False
            else:
                self.log_test("Create Progress", False, f"Status: {response.status_code}", response.text)
                return False
        except Exception as e:
            self.log_test("Create Progress", False, f"Exception: {str(e)}")
            return False

    def test_get_user_progress(self):
        """Test GET /api/progress/{user_id}"""
        if "user" not in self.test_data:
            self.log_test("Get User Progress", False, "No user created in previous test")
            return False
            
        try:
            user_id = self.test_data["user"]["id"]
            response = self.session.get(f"{self.base_url}/progress/{user_id}")
            
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list):
                    self.log_test("Get User Progress", True, f"Retrieved {len(data)} progress records")
                    return True
                else:
                    self.log_test("Get User Progress", False, "Response is not a list", data)
                    return False
            else:
                self.log_test("Get User Progress", False, f"Status: {response.status_code}", response.text)
                return False
        except Exception as e:
            self.log_test("Get User Progress", False, f"Exception: {str(e)}")
            return False

    def test_get_habit_progress(self):
        """Test GET /api/progress/{user_id}/{habit_id}"""
        if "user" not in self.test_data or "habit" not in self.test_data:
            self.log_test("Get Habit Progress", False, "Missing user or habit from previous tests")
            return False
            
        try:
            user_id = self.test_data["user"]["id"]
            habit_id = self.test_data["habit"]["id"]
            response = self.session.get(f"{self.base_url}/progress/{user_id}/{habit_id}")
            
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list):
                    self.log_test("Get Habit Progress", True, f"Retrieved {len(data)} habit-specific progress records")
                    return True
                else:
                    self.log_test("Get Habit Progress", False, "Response is not a list", data)
                    return False
            else:
                self.log_test("Get Habit Progress", False, f"Status: {response.status_code}", response.text)
                return False
        except Exception as e:
            self.log_test("Get Habit Progress", False, f"Exception: {str(e)}")
            return False

    def test_get_statistics(self):
        """Test GET /api/stats/{user_id}"""
        if "user" not in self.test_data:
            self.log_test("Get Statistics", False, "No user created in previous test")
            return False
            
        try:
            user_id = self.test_data["user"]["id"]
            response = self.session.get(f"{self.base_url}/stats/{user_id}")
            
            if response.status_code == 200:
                data = response.json()
                required_fields = ["total_habits", "completion_rate", "longest_streak", "current_streak", "weekly_completion"]
                if all(field in data for field in required_fields):
                    self.log_test("Get Statistics", True, f"Statistics: {data}")
                    return True
                else:
                    self.log_test("Get Statistics", False, "Response missing required statistics fields", data)
                    return False
            else:
                self.log_test("Get Statistics", False, f"Status: {response.status_code}", response.text)
                return False
        except Exception as e:
            self.log_test("Get Statistics", False, f"Exception: {str(e)}")
            return False

    def test_get_motivation(self):
        """Test GET /api/motivation/{user_id} - AI motivational message"""
        if "user" not in self.test_data:
            self.log_test("Get Motivational Message", False, "No user created in previous test")
            return False
            
        try:
            user_id = self.test_data["user"]["id"]
            response = self.session.get(f"{self.base_url}/motivation/{user_id}")
            
            if response.status_code == 200:
                data = response.json()
                if "message" in data and "generated_at" in data:
                    self.log_test("Get Motivational Message", True, f"AI Message: {data['message'][:50]}...")
                    return True
                else:
                    self.log_test("Get Motivational Message", False, "Response missing required fields", data)
                    return False
            else:
                self.log_test("Get Motivational Message", False, f"Status: {response.status_code}", response.text)
                return False
        except Exception as e:
            self.log_test("Get Motivational Message", False, f"Exception: {str(e)}")
            return False

    def test_edge_cases(self):
        """Test edge cases and error handling"""
        edge_case_results = []
        
        # Test non-existent user
        try:
            response = self.session.get(f"{self.base_url}/users/nonexistent_device")
            if response.status_code == 404:
                edge_case_results.append(True)
                self.log_test("Edge Case: Non-existent User", True, "Correctly returned 404")
            else:
                edge_case_results.append(False)
                self.log_test("Edge Case: Non-existent User", False, f"Expected 404, got {response.status_code}")
        except Exception as e:
            edge_case_results.append(False)
            self.log_test("Edge Case: Non-existent User", False, f"Exception: {str(e)}")

        # Test non-existent habit
        try:
            response = self.session.get(f"{self.base_url}/habits/single/nonexistent_habit")
            if response.status_code == 404:
                edge_case_results.append(True)
                self.log_test("Edge Case: Non-existent Habit", True, "Correctly returned 404")
            else:
                edge_case_results.append(False)
                self.log_test("Edge Case: Non-existent Habit", False, f"Expected 404, got {response.status_code}")
        except Exception as e:
            edge_case_results.append(False)
            self.log_test("Edge Case: Non-existent Habit", False, f"Exception: {str(e)}")

        # Test invalid data for user creation
        try:
            invalid_user = {"invalid_field": "test"}
            response = self.session.post(f"{self.base_url}/users", json=invalid_user)
            if response.status_code in [400, 422]:  # Bad request or validation error
                edge_case_results.append(True)
                self.log_test("Edge Case: Invalid User Data", True, f"Correctly rejected invalid data with {response.status_code}")
            else:
                edge_case_results.append(False)
                self.log_test("Edge Case: Invalid User Data", False, f"Expected 400/422, got {response.status_code}")
        except Exception as e:
            edge_case_results.append(False)
            self.log_test("Edge Case: Invalid User Data", False, f"Exception: {str(e)}")

        return all(edge_case_results)

    def run_all_tests(self):
        """Run all backend API tests"""
        print("=" * 60)
        print("DAILY PROGRESS TRACKER - BACKEND API TEST SUITE")
        print("=" * 60)
        print(f"Testing Backend URL: {self.base_url}")
        print()

        # Test sequence
        tests = [
            ("API Health Check", self.test_api_health),
            ("User Management - Create", self.test_create_user),
            ("User Management - Get", self.test_get_user),
            ("User Management - Update", self.test_update_user),
            ("Habit Management - Create", self.test_create_habit),
            ("Habit Management - Get User Habits", self.test_get_user_habits),
            ("Habit Management - Update", self.test_update_habit),
            ("Habit Management - Delete", self.test_delete_habit),
            ("Progress Tracking - Create", self.test_create_progress),
            ("Progress Tracking - Get User Progress", self.test_get_user_progress),
            ("Progress Tracking - Get Habit Progress", self.test_get_habit_progress),
            ("Statistics", self.test_get_statistics),
            ("AI Motivational Message", self.test_get_motivation),
            ("Edge Cases", self.test_edge_cases)
        ]

        results = []
        for test_name, test_func in tests:
            try:
                result = test_func()
                results.append(result)
            except Exception as e:
                print(f"❌ FAIL: {test_name} - Exception: {str(e)}")
                results.append(False)

        # Summary
        print("=" * 60)
        print("TEST SUMMARY")
        print("=" * 60)
        passed = sum(results)
        total = len(results)
        print(f"Tests Passed: {passed}/{total}")
        print(f"Success Rate: {(passed/total)*100:.1f}%")
        
        if passed == total:
            print("🎉 ALL TESTS PASSED!")
        else:
            print("⚠️  Some tests failed. Check details above.")
        
        return passed == total

def main():
    """Main test execution"""
    tester = APITester(BACKEND_URL)
    success = tester.run_all_tests()
    
    # Exit with appropriate code
    sys.exit(0 if success else 1)

if __name__ == "__main__":
    main()