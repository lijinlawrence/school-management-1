import React from 'react';
import { Card, Row, Col, Statistic } from 'antd';
import {
  UserOutlined,
  TeamOutlined,
  BookOutlined,
  DollarOutlined,
} from '@ant-design/icons';
import AppLayout from '../../components/layout/AppLayout';

const DashboardPage: React.FC = () => {
  return (
    <AppLayout>
      <div className="p-4">
        <h1 className="text-2xl font-bold mb-6">Dashboard</h1>
        
        <Row gutter={[16, 16]}>
          <Col xs={24} sm={12} lg={6}>
            <Card>
              <Statistic
                title="Total Students"
                value={1234}
                prefix={<TeamOutlined />}
              />
            </Card>
          </Col>
          
          <Col xs={24} sm={12} lg={6}>
            <Card>
              <Statistic
                title="Total Teachers"
                value={56}
                prefix={<UserOutlined />}
              />
            </Card>
          </Col>
          
          <Col xs={24} sm={12} lg={6}>
            <Card>
              <Statistic
                title="Total Classes"
                value={24}
                prefix={<BookOutlined />}
              />
            </Card>
          </Col>
          
          <Col xs={24} sm={12} lg={6}>
            <Card>
              <Statistic
                title="Fee Collection"
                value={98765}
                prefix={<DollarOutlined />}
              />
            </Card>
          </Col>
        </Row>

        <Row gutter={[16, 16]} className="mt-6">
          <Col xs={24} lg={12}>
            <Card title="Recent Activities">
              <p>Activity 1</p>
              <p>Activity 2</p>
              <p>Activity 3</p>
            </Card>
          </Col>
          
          <Col xs={24} lg={12}>
            <Card title="Upcoming Events">
              <p>Event 1</p>
              <p>Event 2</p>
              <p>Event 3</p>
            </Card>
          </Col>
        </Row>
      </div>
    </AppLayout>
  );
};

export default DashboardPage; 