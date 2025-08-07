import React from 'react';
import { Card, Tabs, Form, Input, Button, Switch } from 'antd';
import AppLayout from '../../components/layout/AppLayout';

const { TabPane } = Tabs;

const SettingsPage: React.FC = () => {
  return (
    <AppLayout>
      <div className="p-4">
        <h1 className="text-2xl font-bold mb-6">Settings</h1>

        <Card>
          <Tabs defaultActiveKey="1">
            <TabPane tab="Profile" key="1">
              <Form layout="vertical">
                <Form.Item label="Name" name="name">
                  <Input />
                </Form.Item>
                <Form.Item label="Email" name="email">
                  <Input />
                </Form.Item>
                <Form.Item label="Phone" name="phone">
                  <Input />
                </Form.Item>
                <Form.Item>
                  <Button type="primary">Save Changes</Button>
                </Form.Item>
              </Form>
            </TabPane>

            <TabPane tab="Preferences" key="2">
              <Form layout="vertical">
                <Form.Item label="Dark Mode" name="darkMode">
                  <Switch />
                </Form.Item>
                <Form.Item label="Email Notifications" name="emailNotifications">
                  <Switch defaultChecked />
                </Form.Item>
                <Form.Item>
                  <Button type="primary">Save Preferences</Button>
                </Form.Item>
              </Form>
            </TabPane>

            <TabPane tab="Security" key="3">
              <Form layout="vertical">
                <Form.Item label="Current Password" name="currentPassword">
                  <Input.Password />
                </Form.Item>
                <Form.Item label="New Password" name="newPassword">
                  <Input.Password />
                </Form.Item>
                <Form.Item label="Confirm Password" name="confirmPassword">
                  <Input.Password />
                </Form.Item>
                <Form.Item>
                  <Button type="primary">Change Password</Button>
                </Form.Item>
              </Form>
            </TabPane>
          </Tabs>
        </Card>
      </div>
    </AppLayout>
  );
};

export default SettingsPage; 