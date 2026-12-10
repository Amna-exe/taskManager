import os
import uuid

import pytest
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait


BASE_URL = os.environ.get("APP_URL", "http://taskapp:3000")


@pytest.fixture
def driver():
    options = Options()
    options.binary_location = os.environ.get("CHROME_BIN", "/usr/bin/chromium")
    options.add_argument("--headless")
    options.add_argument("--no-sandbox")
    options.add_argument("--disable-dev-shm-usage")
    browser = webdriver.Chrome(
        service=Service(os.environ.get("CHROMEDRIVER", "/usr/bin/chromedriver")),
        options=options,
    )
    browser.set_window_size(1280, 900)
    yield browser
    browser.quit()


def unique_task_name():
    return f"Selenium task {uuid.uuid4()}"


def add_task(driver, title):
    task_input = driver.find_element(By.CSS_SELECTOR, '[data-testid="task-input"]')
    task_input.send_keys(title)
    driver.find_element(By.CSS_SELECTOR, '[data-testid="add-task"]').click()
    return WebDriverWait(driver, 10).until(
        EC.visibility_of_element_located(
            (By.XPATH, f'//li[@data-testid="task-item"]//*[normalize-space()="{title}"]')
        )
    )


def test_tc01_homepage_displays_task_manager_heading(driver):
    driver.get(BASE_URL)
    heading = WebDriverWait(driver, 10).until(
        EC.visibility_of_element_located((By.TAG_NAME, "h1"))
    )

    assert heading.text == "Task Manager"


def test_tc02_add_task_and_verify_it_appears(driver):
    driver.get(BASE_URL)
    title = unique_task_name()

    task = add_task(driver, title)

    assert task.text == title


def test_tc03_task_persists_after_refresh(driver):
    driver.get(BASE_URL)
    title = unique_task_name()
    add_task(driver, title)

    driver.refresh()

    task = WebDriverWait(driver, 10).until(
        EC.visibility_of_element_located(
            (By.XPATH, f'//li[@data-testid="task-item"]//*[normalize-space()="{title}"]')
        )
    )
    assert task.text == title


def test_tc04_delete_task_and_verify_it_disappears(driver):
    driver.get(BASE_URL)
    title = unique_task_name()
    add_task(driver, title)
    task_item = driver.find_element(
        By.XPATH, f'//li[@data-testid="task-item"][.//*[normalize-space()="{title}"]]'
    )
    task_item.find_element(By.CSS_SELECTOR, '[data-action="delete"]').click()

    WebDriverWait(driver, 10).until(
        EC.invisibility_of_element_located(
            (By.XPATH, f'//li[@data-testid="task-item"]//*[normalize-space()="{title}"]')
        )
    )
