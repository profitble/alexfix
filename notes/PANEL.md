# **MoreThanPanel API Documentation**

**Base URL:** `https://morethanpanel.com/api/v2`
**Method:** `POST`
**Format:** `JSON`
**Get API Key:** Available on your **Account** page.

---

## **Service List**

### **Parameters**

| Parameter | Description  |
| --------- | ------------ |
| `key`     | Your API key |
| `action`  | `services`   |

### **Example Response**

```json
[
  {
    "service": 1,
    "name": "Followers",
    "type": "Default",
    "category": "First Category",
    "rate": "0.90",
    "min": "50",
    "max": "10000",
    "refill": true,
    "cancel": true
  },
  {
    "service": 2,
    "name": "Comments",
    "type": "Custom Comments",
    "category": "Second Category",
    "rate": "8",
    "min": "10",
    "max": "1500",
    "refill": false,
    "cancel": true
  }
]
```

---

## **Add Order**

### **Parameters**

| Parameter               | Description         |
| ----------------------- | ------------------- |
| `key`                   | Your API key        |
| `action`                | `add`               |
| `service`               | Service ID          |
| `link`                  | Link to page        |
| `quantity`              | Required quantity   |
| `runs` *(optional)*     | Number of runs      |
| `interval` *(optional)* | Interval in minutes |

### **Example Response**

```json
{
  "order": 23501
}
```

---

## **Order Status**

### **Parameters**

| Parameter | Description  |
| --------- | ------------ |
| `key`     | Your API key |
| `action`  | `status`     |
| `order`   | Order ID     |

### **Example Response**

```json
{
  "charge": "0.27819",
  "start_count": "3572",
  "status": "Partial",
  "remains": "157",
  "currency": "USD"
}
```

---

## **Multiple Orders Status**

### **Parameters**

| Parameter | Description                           |
| --------- | ------------------------------------- |
| `key`     | Your API key                          |
| `action`  | `status`                              |
| `orders`  | Comma-separated order IDs (up to 100) |

### **Example Response**

```json
{
  "1": {
    "charge": "0.27819",
    "start_count": "3572",
    "status": "Partial",
    "remains": "157",
    "currency": "USD"
  },
  "10": {
    "error": "Incorrect order ID"
  },
  "100": {
    "charge": "1.44219",
    "start_count": "234",
    "status": "In progress",
    "remains": "10",
    "currency": "USD"
  }
}
```

---

## **Create Refill**

### **Parameters**

| Parameter | Description  |
| --------- | ------------ |
| `key`     | Your API key |
| `action`  | `refill`     |
| `order`   | Order ID     |

### **Example Response**

```json
{
  "refill": "1"
}
```

---

## **Create Multiple Refills**

### **Parameters**

| Parameter | Description                           |
| --------- | ------------------------------------- |
| `key`     | Your API key                          |
| `action`  | `refill`                              |
| `orders`  | Comma-separated order IDs (up to 100) |

### **Example Response**

```json
[
  {
    "order": 1,
    "refill": 1
  },
  {
    "order": 2,
    "refill": 2
  },
  {
    "order": 3,
    "refill": {
      "error": "Incorrect order ID"
    }
  }
]
```

---

## **Get Refill Status**

### **Parameters**

| Parameter | Description     |
| --------- | --------------- |
| `key`     | Your API key    |
| `action`  | `refill_status` |
| `refill`  | Refill ID       |

### **Example Response**

```json
{
  "status": "Completed"
}
```

---

## **Get Multiple Refill Status**

### **Parameters**

| Parameter | Description                            |
| --------- | -------------------------------------- |
| `key`     | Your API key                           |
| `action`  | `refill_status`                        |
| `refills` | Comma-separated refill IDs (up to 100) |

### **Example Response**

```json
[
  {
    "refill": 1,
    "status": "Completed"
  },
  {
    "refill": 2,
    "status": "Rejected"
  },
  {
    "refill": 3,
    "status": {
      "error": "Refill not found"
    }
  }
]
```

---

## **Create Cancel Request**

### **Parameters**

| Parameter | Description                           |
| --------- | ------------------------------------- |
| `key`     | Your API key                          |
| `action`  | `cancel`                              |
| `orders`  | Comma-separated order IDs (up to 100) |

### **Example Response**

```json
[
  {
    "order": 9,
    "cancel": {
      "error": "Incorrect order ID"
    }
  },
  {
    "order": 2,
    "cancel": 1
  }
]
```

---

## **User Balance**

### **Parameters**

| Parameter | Description  |
| --------- | ------------ |
| `key`     | Your API key |
| `action`  | `balance`    |

### **Example Response**

```json
{
  "balance": "100.84292",
  "currency": "USD"
}