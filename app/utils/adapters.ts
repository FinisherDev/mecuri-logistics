import { DeliveryOffer, OfferAcceptance, User } from "../services/types";
import { UserData } from "./auth-storage";

export function adaptUser(raw: any): UserData {
    return {
        id: raw.id,
        email: raw.email,
        first_name: raw.first_name,
        last_name: raw.last_name,
        phone: raw.phone_number,
        role: raw.role === "rider" ? "merchant" : "customer",
    };
};

export function adaptCallUser(raw: any): User {
    return {
        id: raw.id,
        email: raw.email,
        first_name: raw.first_name,
        last_name: raw.last_name,
        phone: raw.phone
    }
}

export function adaptNewOffer(raw: any): DeliveryOffer{
    return {
        id: raw.id,
        customer: {
            id: raw.customer.id,
            email: raw.customer.email,
            first_name: raw.customer.first_name,
            last_name: raw.customer.last_name,
            phone: raw.customer.phone,
        },
        rider: {
            id: raw.rider.id,
            email: raw.rider.email,
            first_name: raw.rider.first_name,
            last_name: raw.rider.last_name,
            phone: raw.rider.phone,
        },
        customer_fee: raw.fare,
        price: 0,
        driver_counter_fee: null,
        current_fee: 0,
        negotiation_count: 0,
        max_negotiations: 2,
        package_description: raw.package_category,
        package_weight: raw.package_type,
        created_at: raw.created_at,
        expires_at: raw.expires_at
    };
};

export function adaptOfferAcceptance(raw: any): OfferAcceptance{
    return {
        id: raw.id,
        rider: {
            id: raw.rider.id,
            email: raw.rider.email,
            first_name: raw.rider.first_name,
            last_name: raw.rider.last_name,
            phone: raw.rider.phone,
        },
        amount: raw.amount
    };
};